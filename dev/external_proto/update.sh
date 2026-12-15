PROTOVALIDATE_URL='https://raw.githubusercontent.com/bufbuild/protovalidate/v1.3.0/proto/protovalidate'
GOOGLEAPIS_URL='https://raw.githubusercontent.com/googleapis/googleapis/b958589b4265234f5052c120077ca729f9e372e7'

EXTERNAL_PROTOS=(
    'google/protobuf/empty.proto protoc'
    'google/protobuf/descriptor.proto protoc'
    'google/protobuf/duration.proto protoc'
    'google/protobuf/field_mask.proto protoc'
    'google/protobuf/timestamp.proto protoc'
    "google/api/annotations.proto ${GOOGLEAPIS_URL}/google/api/annotations.proto"
    "google/api/http.proto ${GOOGLEAPIS_URL}/google/api/http.proto"
    "buf/validate/validate.proto ${PROTOVALIDATE_URL}/buf/validate/validate.proto"
)

repository_directory="$(git rev-parse --show-toplevel)"
external_proto_directory="${repository_directory}/external_proto"
proto_directory="${external_proto_directory}/proto"
output_path="${external_proto_directory}/external.binpb"
asset_path="${repository_directory}/packages/zod-to-proto/src/proto3_protoset/assets/external_descriptor_set.ts"
import_paths=()

rm -rf "${proto_directory}"

for external_proto in "${EXTERNAL_PROTOS[@]}"; do
    read -r import_path source <<< "${external_proto}"
    destination="${proto_directory}/${import_path}"

    mkdir -p "$(dirname "${destination}")"

    if [[ "${source}" == 'protoc' ]]; then
        install -m 0644 "${PROTOC_INCLUDE}/${import_path}" "${destination}"
    else
        curl --silent --show-error --fail --location --output "${destination}" "${source}"
    fi

    import_paths+=("${import_path}")
done

protoc \
    --proto_path="${proto_directory}" \
    --include_imports \
    --descriptor_set_out="${output_path}" \
    "${import_paths[@]}"

mkdir -p "$(dirname "${asset_path}")"

printf "export const EXTERNAL_DESCRIPTOR_SET =\n    '%s'\n" \
    "$(base64 --wrap=0 "${output_path}")" > "${asset_path}"

echo "Wrote ${#EXTERNAL_PROTOS[@]} protos to ${output_path}"
