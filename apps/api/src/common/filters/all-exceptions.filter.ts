import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';

interface ErrorBody {
  statusCode: number;
  error: string;
  message: string;
  details: string[];
}

/** Normalises every error to { statusCode, error, message, details }. */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    let body: ErrorBody;
    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      const res = exception.getResponse();
      if (typeof res === 'string') {
        body = {
          statusCode,
          error: httpErrorName(statusCode) ?? exception.name,
          message: res,
          details: [],
        };
      } else {
        const obj = res as Record<string, unknown>;
        const rawMessage = obj.message ?? exception.message;
        const details = Array.isArray(rawMessage)
          ? (rawMessage as string[])
          : Array.isArray(obj.details)
            ? (obj.details as string[])
            : [];
        body = {
          statusCode,
          // Prefer the standard HTTP reason phrase so exotic exception names
          // (e.g. ThrottlerException) still produce the documented envelope.
          error:
            httpErrorName(statusCode) ??
            (typeof obj.error === 'string' ? obj.error : 'Error'),
          message: Array.isArray(rawMessage)
            ? 'Validation failed'
            : String(rawMessage),
          details,
        };
      }
    } else {
      this.logger.error(
        exception instanceof Error ? exception.stack : String(exception),
      );
      body = {
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        error: 'Internal Server Error',
        message: 'Unexpected server error',
        details: [],
      };
    }
    response.status(body.statusCode).json(body);
  }
}

function httpErrorName(statusCode: number): string | undefined {
  return {
    400: 'Bad Request',
    401: 'Unauthorized',
    403: 'Forbidden',
    404: 'Not Found',
    409: 'Conflict',
    413: 'Payload Too Large',
    422: 'Unprocessable Entity',
    429: 'Too Many Requests',
  }[statusCode];
}
