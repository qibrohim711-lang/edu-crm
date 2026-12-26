import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Response } from 'express';

@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter implements ExceptionFilter {
  catch(exception: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    const status = exception.code === 'P2002' || exception.code === 'P2034' ? HttpStatus.CONFLICT : exception.code === 'P2025' ? HttpStatus.NOT_FOUND : exception.code === 'P2003' ? HttpStatus.BAD_REQUEST : HttpStatus.INTERNAL_SERVER_ERROR;
    const message = exception.code === 'P2034' ? 'Concurrent update conflict; retry the request' : status === HttpStatus.CONFLICT ? 'Bu qiymat avval ishlatilgan' : status === HttpStatus.NOT_FOUND ? 'Yozuv topilmadi' : status === HttpStatus.BAD_REQUEST ? 'Bog‘liq yozuv mavjud emas' : 'Ma’lumotlar bazasi xatosi';
    response.status(status).json({ statusCode: status, message });
  }
}
