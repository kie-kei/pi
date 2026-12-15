// Pack both from a clean offline build. Does not publish or change the workspace manifests.
import { execFileSync } from "node:child_process";
import { chmodSync, copyFileSync, cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const destination = resolve(process.argv[2] ?? ".");
const version = "1.7.0-pocket.1";
const stage = mkdtempSync(join(tmpdir(), "pi-pair-"));
mkdirSync(destination, { recursive: true });

try {
	for (const name of ["ai", "durable"]) {
		const source = join(root, "packages", name);
		const dir = join(stage, name);
		const manifest = JSON.parse(readFileSync(join(source, "package.json"), "utf8"));
		if (manifest.version !== "1.7.0") throw new Error("Review upstream before releasing a new base");
		manifest.name = `@kie-kei/pi-${name}`;
		manifest.version = version;
		manifest.repository.url = "git+https://github.com/kie-kei/pi.git";
		manifest.files = ["dist", "README.md", "LICENSE"];
		delete manifest.scripts;
		delete manifest.devDependencies;
		if (name === "durable") manifest.dependencies["@earendil-works/pi-ai"] = `npm:@kie-kei/pi-ai@${version}`;
		mkdirSync(dir);
		cpSync(join(source, "dist"), join(dir, "dist"), { recursive: true, filter: path => !path.endsWith(".map") });
		copyFileSync(join(source, "README.md"), join(dir, "README.md"));
		copyFileSync(join(root, "LICENSE"), join(dir, "LICENSE"));
		writeFileSync(join(dir, "package.json"), `${JSON.stringify(manifest, null, 2)}\n`);
		// A private build umask must not make the installed files unreadable to the runtime user.
		for (const item of readdirSync(dir, { recursive: true, withFileTypes: true })) {
			if (item.isFile()) chmodSync(join(item.parentPath, item.name), 0o644);
		}
		execFileSync("npm", ["pack", "--ignore-scripts", "--silent", "--pack-destination", destination], {
			cwd: dir,
			stdio: "inherit",
		});
	}
} finally {
	rmSync(stage, { recursive: true, force: true });
}
