// Use global.jest from the test environment to avoid duplicate jest declarations.
const childImpl = { info: global.jest.fn(), error: global.jest.fn(), debug: global.jest.fn(), warn: global.jest.fn() };

const logger = {
  info: global.jest.fn(),
  debug: global.jest.fn(),
  warn: global.jest.fn(),
  error: global.jest.fn(),
  child: global.jest.fn(() => childImpl),
};

module.exports = { logger };
