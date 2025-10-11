export const rekognitionService = {
  moderateContent: jest.fn().mockResolvedValue({ isInappropriate: false, categories: [] }),
};

export default { rekognitionService };
