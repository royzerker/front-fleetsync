# Frontend FleetSync (Angular 22) servido por nginx, que también hace de proxy al backend.
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npx ng build

FROM nginx:1.27-alpine
# URL del backend al que nginx reenvía /api, /ws y /uploads.
# En Linux, host.docker.internal requiere --add-host=host.docker.internal:host-gateway.
ENV BACKEND_URL=http://host.docker.internal:8080
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist/fleetsync-frontend/browser /usr/share/nginx/html
EXPOSE 80
