import { NestFactory, Reflector } from '@nestjs/core'
import { AppModule } from './app.module'
import { json, urlencoded } from 'express'
import { ClassSerializerInterceptor, Logger } from '@nestjs/common'

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { cors: true })
  const globalPrefix = 'api/v1'
  app.use(json({ limit: '50mb' }))
  app.use(urlencoded({ extended: true, limit: '50mb' }))
  app.useGlobalInterceptors(new ClassSerializerInterceptor(app.get(Reflector)))
  app.setGlobalPrefix(globalPrefix)

  const port = 3333

  await app.listen(port, () => {
    Logger.log(`REST API on http://localhost:${port}/${globalPrefix}`)
  })
}
bootstrap()
