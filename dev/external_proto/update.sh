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

external_proto_directory="$(git rev-parse --show-toplevel)/poc/external_proto"
proto_directory="${external_proto_directory}/proto"
output_path="${external_proto_directory}/external.binpb"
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

echo "Wrote ${#EXTERNAL_PROTOS[@]} protos to ${output_path}"
