## Installation

### Bun

```sh
bun add {{ pkg.name }}@{{ pkg.version }} {{ siblings.zodToProto.name }} zod
```

### Yarn

```sh
yarn add {{ pkg.name }}@{{ pkg.version }} {{ siblings.zodToProto.name }} zod
```

### NPM

```sh
npm install {{ pkg.name }}@{{ pkg.version }} {{ siblings.zodToProto.name }} zod
```

### Effect and NestJS

`{{ pkg.name }}/effect` needs `effect`:

```sh
bun add effect
```

`{{ pkg.name }}/nestjs` needs NestJS and its peers:

```sh
bun add @nestjs/common @nestjs/core @nestjs/microservices reflect-metadata rxjs
```

`{{ pkg.name }}/nestjs` loads NestJS 12, which is ESM-only: `require` needs
Node ≥ 20.19 or ≥ 22.12.
