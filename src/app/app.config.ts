import { ApplicationConfig, provideZonelessChangeDetection } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { routes } from './app.routes';
import { microserviceRoutingInterceptor } from './shared/interceptors/microservice-routing.interceptor';
import { authTokenInterceptor } from './iam/infrastructure/interceptors/auth-token.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideRouter(routes),
    provideHttpClient(withInterceptors([authTokenInterceptor, microserviceRoutingInterceptor])),
  ]
};
