// Use global.jest from test environment
const comprehendService = {
  analyzeSentiment: global.jest.fn().mockResolvedValue({ sentiment: 'NEUTRAL' }),
};

module.exports = { comprehendService };
