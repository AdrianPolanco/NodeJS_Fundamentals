# Imagen de producción (en modo test) de la API. Build en tres etapas para que la
# imagen final no lleve TypeScript, ESLint, tests ni código fuente.
# La versión de Node debe coincidir con .nvmrc y con "engines" de package.json.
ARG NODE_VERSION=24

# --- Etapa 1: compila TypeScript a dist/ (necesita las devDependencies) ---
FROM node:${NODE_VERSION}-alpine AS build
WORKDIR /app

# Primero solo los manifiestos: mientras no cambien, Docker reutiliza la capa de npm ci.
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts

COPY tsconfig.json tsconfig.build.json ./
COPY src ./src
RUN npm run build

# --- Etapa 2: solo las dependencias de producción ---
FROM node:${NODE_VERSION}-alpine AS prod-deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts

# --- Etapa 3: imagen final ---
FROM node:${NODE_VERSION}-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app

COPY --from=prod-deps --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --chown=node:node package.json ./

# No corre como root: si alguien explota la app, no tiene privilegios en el contenedor.
USER node

# Solo documenta el puerto; el real lo define la variable PORT (por defecto 3000).
EXPOSE 3000

# Forma exec (JSON): node es el proceso principal y recibe SIGTERM directamente,
# lo que permite un cierre ordenado. Con "npm start" la señal no le llegaría.
CMD ["node", "dist/main.js"]
