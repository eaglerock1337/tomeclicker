{
  description = "Tomeclicker Svelte dev shell";

  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixos-25.11";

  outputs = { self, nixpkgs, ... }: let
    system = "x86_64-linux";
    pkgs = import nixpkgs { inherit system; };
  in {
    devShells.${system}.default = pkgs.mkShell {
      name = "tomeclicker-dev";

      packages = [
        # Node >= 22.22.2 (package.json engines; semantic-release plugins and engine-strict). nodejs_22 on 25.11
        # ships its own npm.
        pkgs.nodejs_22
      ];

      shellHook = ''
        export PATH="./node_modules/.bin:$PATH"

        # Reinstall when the lockfile changed since the last install (new deps
        # after a pull). npm ci also re-activates the husky hooks.
        if [ ! -f node_modules/.package-lock.json ] || [ package-lock.json -nt node_modules/.package-lock.json ]; then
          echo "📦 dependencies out of date, running npm ci..."
          npm ci
        fi

        echo "🧙 Tomeclicker dev shell ready!"
        echo "👉 Common commands: npm run dev | build | preview | check"
      '';
    };
  };
}
