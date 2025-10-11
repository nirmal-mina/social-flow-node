// Use global.jest from test environment
const rekognitionService = {
  moderateContent: global.jest.fn().mockResolvedValue({ isInappropriate: false, categories: [] }),
};

module.exports = { rekognitionService };
