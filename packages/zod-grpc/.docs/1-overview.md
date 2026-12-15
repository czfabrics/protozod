## Overview

{{ pkg.description }}

### Key Features

- **No codegen**: Serve and call gRPC services straight from the Zod schemas of
  a `{{ siblings.zodToProto.name }}` definition.
- **Runtime codecs**: Encode and decode with the JS shapes the schemas were
  written in, byte-identical on the wire to the generated `.proto`.
- **Zod validation**: Every request and response is parsed by its schema.
- **Typed services and clients**: `RpcService`, `RpcServer`, `RpcContract` and
  `RpcClient` infer handlers and calls from the schemas.
