FROM node:26.15.0-slim
WORKDIR /work
COPY package.json package-lock.json ./
COPY sample-project/package.json sample-project/
COPY pipeline/package.json pipeline/
RUN npm ci --workspace sample-project --include-workspace-root --ignore-scripts
WORKDIR /work/project
ENV HOME=/tmp NO_COLOR=1 PATH=/work/node_modules/.bin:$PATH
USER node
