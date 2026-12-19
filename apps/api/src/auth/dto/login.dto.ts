import { IsEmail, IsOptional, IsString, MaxLength } from 'class-validator';

export class LoginDto {
  @IsEmail()
  email: string;

  @IsString()
  password: string;

  /**
   * Optional institution slug. The login form offers it because the same email
   * address can exist at two institutions. It has to be declared here: the
   * global ValidationPipe runs with forbidNonWhitelisted, so an undeclared
   * property is rejected with a 400 before the service ever sees the request —
   * which locked out everyone who filled in an optional field.
   */
  @IsOptional()
  @IsString()
  @MaxLength(60)
  institutionCode?: string;
}
