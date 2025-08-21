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
