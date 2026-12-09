# --- build do frontend ---
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Sem VITE_SERVER_URL: em produção o site fala com a API na mesma origem.
RUN npm run build

# --- servidor web: nginx com o frontend estático + proxy para a API (nginx.conf embutido) ---
FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
