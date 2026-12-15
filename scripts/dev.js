const { spawn } = require("node:child_process");
const path = require("node:path");

const npmCli = process.env.npm_execpath;

if (!npmCli) {
	console.error("Start both projects with `npm run dev`.");
	process.exit(1);
}

let stopping = false;
const children = [];

function stopAll(exitCode) {
	if (stopping) return;
	stopping = true;
	process.exitCode = exitCode;

	for (const child of children) {
		if (child.exitCode === null && child.signalCode === null) {
			child.kill();
		}
	}
}

for (const project of ["server", "client"]) {
	const child = spawn(
		process.execPath,
		[npmCli, "run", "dev", "--prefix", project],
		{
			cwd: path.resolve(__dirname, ".."),
			stdio: "inherit",
		}
	);

	children.push(child);
	child.on("error", (error) => {
		console.error(`Failed to start ${project}:`, error);
		stopAll(1);
	});
	child.on("exit", (code, signal) => {
		if (!stopping) {
			if (signal) {
				console.error(`${project} exited after ${signal}`);
			} else if (code !== 0) {
				console.error(`${project} exited with code ${code}`);
			}
			stopAll(code === 0 ? 0 : 1);
		}
	});
}

process.on("SIGINT", () => stopAll(130));
process.on("SIGTERM", () => stopAll(143));
