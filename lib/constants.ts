// Device dimensions for App Store screenshots
export const deviceDimensions = {
  // iPhone 6.9"
  iphone16promax: { width: 1290, height: 2796 },
  // iPhone 6.5"
  iphone14plus: { width: 1284, height: 2778 },
  // iPad 11"
  ipad11: { width: 1488, height: 2266 },
};

// Fastlane only accepts 1290 x 2796 for 6.9 display
export const canvasDimensions = {
  ...deviceDimensions,
};

export const devicesIphone = {
  iphone16promax: "iPhone 16 Pro Max 6.9\"",
  iphone14plus: "iPhone 14 Plus 6.5\"",
};

export const devicesIpad = {
  ipad11: "iPad Pro 11\"",
};

// Android devices removed per requirement

export const deviceNames = {
  ...devicesIphone,
  ...devicesIpad,
};

export const deviceDisplaySizes = {
  iphone16promax: '6.9"',
  iphone14plus: '6.5"',
  ipad11: '11"',
};

// Export platform dimensions
export const exportPlatformDimensions = {
  "ios-phone-69": { width: 1290, height: 2796, name: "iOS Phones - 6.9\"" },
  "ios-ipad-13": { width: 2048, height: 2732, name: "iOS iPad - 13\"" },
  "android-phone-169": { width: 2160, height: 3840, name: "Android Phones - 16:9" },
  "android-tablet-169": { width: 2160, height: 3840, name: "Android 10\" Tablets - 16:9" },
};

// Device type detection based on image dimensions
export const detectDeviceType = (width: number, height: number): 'phone' | 'tablet' => {
  const ratio = width / height;
  
  // Specific iPhone sizes - definitely phone
  if ((width === 1290 && height === 2796) || // iPhone 16 Pro Max
      (width === 1284 && height === 2778) || // iPhone 14 Plus
      (width === 1242 && height === 2688) || // iPhone XS Max
      (width === 1125 && height === 2436) || // iPhone X/XS
      (width === 828 && height === 1792) ||  // iPhone XR
      (width === 750 && height === 1334) ||  // iPhone 6/7/8
      (width === 640 && height === 1136)) {  // iPhone 5
    return 'phone';
  }
  
  // Specific iPad sizes - definitely tablet
  if ((width === 1488 && height === 2266) || // iPad Pro 11"
      (width === 2048 && height === 2732) || // iPad Pro 12.9"
      (width === 1536 && height === 2048) || // iPad 9.7"
      (width === 1620 && height === 2160) || // iPad Air 10.9"
      (width === 1640 && height === 2360) || // iPad Pro 11" newer
      (width === 1668 && height === 2388) || // iPad Pro 11" (3rd gen)
      (width === 1668 && height === 2224) || // iPad Pro 10.5"
      (width === 2224 && height === 1668)) { // iPad Pro 10.5" landscape
    return 'tablet';
  }
  
  // Size-based detection - large sizes are generally tablets
  const pixelCount = width * height;
  
  // Very high resolution = tablet
  if (pixelCount > 2500000) { // ~2.5MP and above
    return 'tablet';
  }
  
  // Width 1000+ and height 1400+ = high probability of being tablet
  if (width >= 1000 && height >= 1400) {
    return 'tablet';
  }
  
  // iPhones are generally very narrow (ratio < 0.55)
  // iPads are more square-like (ratio > 0.65)
  if (ratio < 0.55) {
    return 'phone';
  } else if (ratio > 0.65) {
    return 'tablet';
  }
  
  // Size check for uncertain cases
  // Small sizes are phone, large sizes are tablet
  return pixelCount < 1800000 ? 'phone' : 'tablet';
};

// Determine which device best matches the uploaded photo
export const getBestMatchingDevice = (width: number, height: number): keyof typeof deviceDimensions => {
  const deviceType = detectDeviceType(width, height);
  
  if (deviceType === 'tablet') {
    return 'ipad11'; // Default tablet
  }
  
  // Find closest size for phone
  const phoneDimensions = Object.entries(deviceDimensions).filter(([key]) => 
    key.startsWith('iphone')
  );
  
  let bestMatch = 'iphone16promax'; // default
  let minDifference = Infinity;
  
  phoneDimensions.forEach(([key, dims]) => {
    const widthDiff = Math.abs(dims.width - width);
    const heightDiff = Math.abs(dims.height - height);
    const totalDiff = widthDiff + heightDiff;
    
    if (totalDiff < minDifference) {
      minDifference = totalDiff;
      bestMatch = key as keyof typeof deviceDimensions;
    }
  });
  
  return bestMatch;
};

export const defaultConfigs = {
  iphone16promax: {
    textColor: "#11181C",
    backgroundColor: "#dcf7fd",
    bezelWidth: 20,
    bezelColor: "#11181C",
    fontFamily: "Fredoka, sans-serif",
    fontSize: 100,
    fontWeight: "500",
    bezelTopDistance: 493,
    textTopDistance: 234,
    deviceSizeFactor: 1.1,
    borderRadius: 50,
  },
  iphone14plus: {
    textColor: "#11181C",
    backgroundColor: "#dcf7fd",
    bezelWidth: 20,
    bezelColor: "#11181C",
    fontFamily: "Fredoka, sans-serif",
    fontSize: 100,
    fontWeight: "500",
    bezelTopDistance: 493,
    textTopDistance: 234,
    deviceSizeFactor: 1.1,
    borderRadius: 50,
  },
  ipad11: {
    textColor: "#11181C",
    backgroundColor: "#dcf7fd",
    bezelWidth: 25,
    bezelColor: "#11181C",
    fontFamily: "Fredoka, sans-serif",
    fontSize: 100,
    fontWeight: "500",
    bezelTopDistance: 467,
    textTopDistance: 250,
    deviceSizeFactor: 1.1,
    borderRadius: 40,
  },
};
