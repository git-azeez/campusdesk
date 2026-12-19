import {
  IsEmail,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateContactDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name: string;

  @IsEmail()
  email: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  institutionName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  role?: string;

  @IsString()
  @MinLength(5)
  @MaxLength(4000)
  message: string;

  /** Honeypot — bots fill this in; it must stay empty. */
  @IsOptional()
  @IsString()
  @MaxLength(200)
  website?: string;
}
