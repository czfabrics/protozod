## Overview

{{ pkg.description }}

### Key Features

- **Zod support**: Write your Zod schemas and convert them to Protobuf definitions.
- **Typesafe Zod conversion**: If it throws a TypeScript error, it’s not supported. Simple as that.
- **gRPC support**: Define your gRPC services in a TypeScript-first way.
- **Type-safe structured objects**: Write your Protobuf definitions in a TypeScript-first way and convert them into proto3 files.
- **Flexible Zod conversion**: Write custom transformers to modify Protobuf definitions after conversion.

To serve or call these services without a `.proto` file, see
[`{{ siblings.zodGrpc.name }}`]({{ siblings.zodGrpc.homepage }}).
