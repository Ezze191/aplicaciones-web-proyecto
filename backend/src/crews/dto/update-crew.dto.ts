import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { PolygonPointDto } from './create-crew.dto';

export class UpdateCrewDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(3)
  @ValidateNested({ each: true })
  @Type(() => PolygonPointDto)
  polygonCoordinates?: PolygonPointDto[];

  @IsOptional()
  @IsString()
  @MaxLength(100)
  leaderFirstName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  leaderLastName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  leaderPhone?: string;

  @IsOptional()
  @IsString()
  @MinLength(8, {
    message: 'La nueva contraseña debe tener al menos 8 caracteres.',
  })
  @MaxLength(72)
  leaderPassword?: string;

  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  workerIds?: string[];
}
