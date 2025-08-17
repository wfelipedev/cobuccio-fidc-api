import { Injectable, NestMiddleware, Logger } from '@nestjs/common'

import { Request, Response, NextFunction } from 'express'

@Injectable()
export class AppLoggerMiddleware implements NestMiddleware {
  private logger = new Logger('HTTP')

  use(request: Request, response: Response, next: NextFunction): void {
    const { method, originalUrl } = request

    const start = Date.now()
    response.on('close', () => {
      const { statusCode, statusMessage } = response

      const message = `${method} ${statusCode}:${statusMessage} - ${originalUrl}`
      const timeTaken = Date.now() - start

      if (statusCode >= 500) {
        return this.logger.error(`${message}  -  ${timeTaken}ms`)
      }

      if (statusCode >= 400) {
        return this.logger.warn(`${message}  -  ${timeTaken}ms`)
      }

      return this.logger.log(`${message}  -  ${timeTaken}ms`)
    })

    next()
  }
}
