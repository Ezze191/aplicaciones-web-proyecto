import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import os from 'node:os';
import { resolve } from 'node:path';
import next from 'next';
import qrcode from 'qrcode-terminal';
import selfsigned from 'selfsigned';

const envPath = resolve(process.cwd(), '.env');

if (existsSync(envPath) && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile(envPath);
}

const args = process.argv.slice(2);
const command = args[0] || 'dev';

if (command !== 'start' && command !== 'dev') {
  const nextBin = resolve(process.cwd(), 'node_modules/next/dist/bin/next');
  const child = spawn(process.execPath, [nextBin, ...args], {
    stdio: 'inherit',
    env: process.env,
  });

  child.on('exit', (code, signal) => {
    if (signal) {
      process.kill(process.pid, signal);
      return;
    }
    process.exit(code ?? 0);
  });
} else {
  await startHttpsServer(command === 'dev');
}

function getLanIpv4Addresses() {
  const nets = os.networkInterfaces();
  const preferred = [];
  const secondary = [];

  for (const [ifaceName, entries] of Object.entries(nets)) {
    if (!entries) continue;
    const isVirtual =
      /vethernet|wsl|virtualbox|vmware|docker|hyper-v|loopback|tailscale|zerotier/i.test(
        ifaceName,
      );

    for (const net of entries) {
      if (net.family === 'IPv4' && !net.internal) {
        if (isVirtual) {
          secondary.push(net.address);
        } else {
          preferred.push(net.address);
        }
      }
    }
  }

  return [...new Set([...preferred, ...secondary])];
}

async function getOrCreateLocalCert(lanIps) {
  const certDir = resolve(process.cwd(), '.certs');
  const keyPath = resolve(certDir, 'localhost-key.pem');
  const certPath = resolve(certDir, 'localhost-cert.pem');
  const metaPath = resolve(certDir, 'san-ips.json');

  const expectedIps = ['127.0.0.1', ...lanIps].sort();

  if (existsSync(keyPath) && existsSync(certPath) && existsSync(metaPath)) {
    try {
      const savedIps = JSON.parse(readFileSync(metaPath, 'utf8'));
      if (JSON.stringify(savedIps) === JSON.stringify(expectedIps)) {
        return {
          key: readFileSync(keyPath, 'utf8'),
          cert: readFileSync(certPath, 'utf8'),
        };
      }
    } catch {
      // Regenerar certificado si el archivo de metadatos está corrupto
    }
  }

  mkdirSync(certDir, { recursive: true });

  const altNames = [
    { type: 2, value: 'localhost' },
    ...expectedIps.map((ip) => ({ type: 7, ip })),
  ];

  const pems = await selfsigned.generate(
    [{ name: 'commonName', value: lanIps[0] || 'localhost' }],
    {
      days: 365,
      keySize: 2048,
      algorithm: 'sha256',
      extensions: [
        { name: 'basicConstraints', cA: true },
        {
          name: 'keyUsage',
          keyCertSign: true,
          digitalSignature: true,
          keyEncipherment: true,
        },
        {
          name: 'extKeyUsage',
          serverAuth: true,
          clientAuth: true,
        },
        {
          name: 'subjectAltName',
          altNames,
        },
      ],
    },
  );

  writeFileSync(keyPath, pems.private, 'utf8');
  writeFileSync(certPath, pems.cert, 'utf8');
  writeFileSync(metaPath, JSON.stringify(expectedIps), 'utf8');

  return { key: pems.private, cert: pems.cert };
}

function proxyToBackend(req, res, targetPath, backendHost, backendPort) {
  const headers = { ...req.headers };
  headers['x-forwarded-proto'] = 'https';
  if (req.headers.host) {
    headers['x-forwarded-host'] = req.headers.host;
  }

  const proxyReq = http.request(
    {
      hostname: backendHost,
      port: backendPort,
      path: targetPath,
      method: req.method,
      headers,
    },
    (proxyRes) => {
      res.writeHead(proxyRes.statusCode ?? 502, proxyRes.headers);
      proxyRes.pipe(res, { end: true });
    },
  );

  proxyReq.on('error', () => {
    if (!res.headersSent) {
      res.writeHead(502, { 'Content-Type': 'application/json' });
    }
    res.end(
      JSON.stringify({
        message: 'No se pudo conectar con el servidor backend.',
      }),
    );
  });

  req.pipe(proxyReq, { end: true });
}

async function startHttpsServer(dev) {
  const port = Number(process.env.PORT || 3001);
  const rawBackendIp = process.env.NEXT_PUBLIC_BACKEND_IP?.trim() || '127.0.0.1';
  const backendHost =
    rawBackendIp === 'localhost'
      ? '127.0.0.1'
      : rawBackendIp.replace(/^https?:\/\//, '').split(':')[0];
  const backendPort = Number(process.env.NEXT_PUBLIC_BACKEND_PORT || 3000);

  const lanIps = getLanIpv4Addresses();
  const primaryLanIp = lanIps[0] || 'localhost';
  const { key, cert } = await getOrCreateLocalCert(lanIps);

  const app = next({ dev, hostname: '0.0.0.0', port });
  const handle = app.getRequestHandler();
  await app.prepare();

  const upgradeHandler = app.getUpgradeHandler();

  const requestListener = (req, res) => {
    const reqUrl = req.url || '/';

    if (reqUrl.startsWith('/api-proxy/') || reqUrl === '/api-proxy') {
      const stripped = reqUrl.slice('/api-proxy'.length) || '/';
      proxyToBackend(req, res, stripped, backendHost, backendPort);
      return;
    }

    if (reqUrl.startsWith('/uploads/')) {
      proxyToBackend(req, res, reqUrl, backendHost, backendPort);
      return;
    }

    void handle(req, res);
  };

  const httpServer = http.createServer(requestListener);
  const httpsServer = https.createServer({ key, cert }, requestListener);

  httpServer.on('upgrade', (req, socket, head) => {
    void upgradeHandler(req, socket, head);
  });
  httpsServer.on('upgrade', (req, socket, head) => {
    void upgradeHandler(req, socket, head);
  });

  // Multiplexor TCP: acepta tanto http:// como https:// en el mismo puerto 3001
  const tcpServer = net.createServer((socket) => {
    socket.once('readable', () => {
      const chunk = socket.read(1);
      if (!chunk) {
        socket.destroy();
        return;
      }
      socket.unshift(chunk);
      // 0x16 = TLS Handshake (HTTPS / WSS); cualquier otro byte = HTTP / WS plano
      if (chunk[0] === 0x16) {
        httpsServer.emit('connection', socket);
      } else {
        httpServer.emit('connection', socket);
      }
    });
  });

  tcpServer.listen(port, '0.0.0.0', () => {
    const localHttpUrl = `http://localhost:${port}`;
    const localHttpsUrl = `https://localhost:${port}`;
    const networkUrl = `https://${primaryLanIp}:${port}`;

    console.log('');
    console.log('==============================================================');
    console.log(`  S.I.U. Torreón Alerta · Servidor Dual HTTP/HTTPS (${dev ? 'DEV' : 'PROD'})`);
    console.log('==============================================================');
    console.log(`  Local HTTP:   ${localHttpUrl}`);
    console.log(`  Local HTTPS:  ${localHttpsUrl}`);
    console.log(`  Red LAN:      ${networkUrl}`);
    console.log(`  Backend:      http://${backendHost}:${backendPort} (proxy activo)`);
    console.log('');
    console.log('  Escanea este código QR con tu celular (misma red Wi-Fi):');
    console.log('');
    qrcode.generate(networkUrl, { small: true });
    console.log('');
    console.log('  Nota: Si tu navegador muestra aviso de certificado local,');
    console.log('        toca "Avanzado" -> "Continuar al sitio".');
    console.log('==============================================================');
    console.log('');
  });
}
