{
  description = "protozod";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixpkgs-unstable";
  };

  outputs = { self, nixpkgs }:
    let
      supported_systems = [ "x86_64-linux" "aarch64-linux" "aarch64-darwin" ];
      for_each_supported_system = nixpkgs.lib.genAttrs supported_systems;
    in
    {
      devShells = for_each_supported_system (system:
        let
          pkgs = import nixpkgs {
            inherit system;
            config.allowUnfree = true;
          };

          update_external_protos = pkgs.writeShellApplication {
            name = "update-external-protos";
            runtimeInputs = [
              pkgs.coreutils
              pkgs.curl
              pkgs.git
              pkgs.protobuf
            ];
            runtimeEnv = {
              PROTOC_INCLUDE = "${pkgs.protobuf}/include";
            };
            text = builtins.readFile ./dev/external_proto/update.sh;
          };

          default_shell = pkgs.mkShellNoCC {
            packages = [
              pkgs.bun
              pkgs.gh
              pkgs.nodejs
              pkgs.protobuf
              pkgs.claude-code
              update_external_protos
            ];
          };
        in
        {
          default = default_shell;
          agent = self.devShells.${system}.default;
        });
    };
}
