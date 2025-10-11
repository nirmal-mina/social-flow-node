// Lightweight logger shim used during tests and .js imports.
// This file intentionally avoids importing the TypeScript implementation to
// prevent circular ESM resolution issues when tests import the `.js` path.

export const logger = {
	info: (..._args) => undefined,
	debug: (..._args) => undefined,
	warn: (..._args) => undefined,
	error: (..._args) => undefined,
	child: function () {
		return this;
	},
};

export function createContextLogger(_context) {
	return logger;
}

// timing decorator no-op for shim
export function timing(_target, _propertyKey, descriptor) {
	return descriptor;
}

export const pino = null;

export default logger;
