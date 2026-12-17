FROM node:26.15.0-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY sample-project/package.json sample-project/
COPY pipeline/package.json pipeline/
COPY dashboard/package.json dashboard/
RUN npm ci --ignore-scripts
COPY dashboard dashboard
RUN npm run build --workspace dashboard

FROM node:26.15.0-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
COPY sample-project/package.json sample-project/
COPY pipeline/package.json pipeline/
COPY dashboard/package.json dashboard/
RUN npm ci --omit=dev --ignore-scripts --workspace pipeline --workspace dashboard
COPY pipeline/src pipeline/src
COPY dashboard/server dashboard/server
COPY dashboard/src/route.ts dashboard/src/route.ts
COPY --from=build /app/dashboard/dist dashboard/dist
USER node
EXPOSE 8080
CMD ["node", "dashboard/server/main.ts"]
