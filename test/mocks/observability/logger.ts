// logger mock that supports .child() which returns an object with info/error
const childImpl = { info: jest.fn(), error: jest.fn(), debug: jest.fn(), warn: jest.fn() };

export const logger: any = {
  info: jest.fn(),
  debug: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  child: jest.fn(() => childImpl),
};

export default logger;
