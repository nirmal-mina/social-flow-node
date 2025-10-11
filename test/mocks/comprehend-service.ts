export const comprehendService = {
  analyzeSentiment: jest.fn().mockResolvedValue({ sentiment: 'POSITIVE' }),
};

export default { comprehendService };
