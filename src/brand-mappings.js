/**
 * Built-in model → logo-brand mappings. The EXIF Make is normally enough,
 * but many files omit it or carry a generic make. Model matching fills that
 * gap and gives the custom mapping feature a meaningful baseline.
 */
export const BUILTIN_MODEL_BRANDS = {
  canon: [
    'EOS R1', 'EOS R3', 'EOS R5', 'EOS R5 Mark II', 'EOS R6', 'EOS R6 Mark II',
    'EOS R7', 'EOS R8', 'EOS R10', 'EOS R50', 'EOS R100', 'EOS R', 'EOS RP',
    'EOS-1D X Mark III', 'EOS-1D X Mark II', 'EOS-1D X', 'EOS-1D Mark IV',
    'EOS 5D Mark IV', 'EOS 5D Mark III', 'EOS 5D Mark II', 'EOS 5DS', 'EOS 5DS R',
    'EOS 6D', 'EOS 6D Mark II', 'EOS 7D', 'EOS 7D Mark II',
    'EOS 90D', 'EOS 80D', 'EOS 70D', 'EOS 60D', 'EOS 77D', 'EOS 850D', 'EOS 800D',
    'EOS 700D', 'EOS 650D', 'EOS 600D', 'EOS 550D', 'EOS 500D', 'EOS 450D',
    'EOS M50', 'EOS M50 Mark II', 'EOS M6 Mark II', 'EOS M200', 'EOS M6', 'EOS M5',
    'EOS Rebel T8i', 'EOS Rebel T7', 'EOS Rebel T6', 'EOS Rebel T5',
    'EOS Rebel SL3', 'EOS Rebel SL2', 'EOS SL3', 'EOS T8i', 'EOS T7i', 'EOS T7', 'EOS T6i', 'EOS T6',
  ],
  nikon: [
    'Z 9', 'Z 8', 'Z 7', 'Z 7II', 'Z 7 II', 'Z 7_2', 'Z 6', 'Z 6II', 'Z 6 II', 'Z 6_2',
    'Z 5', 'Z 50', 'Z 30', 'Z fc', 'Z f', 'Z 50II',
    'D5', 'D6', 'D850', 'D810', 'D800', 'D780', 'D750', 'D610', 'D600',
    'D500', 'D7500', 'D7200', 'D7100', 'D7000', 'D5600', 'D5500', 'D5300',
    'D5200', 'D5100', 'D3500', 'D3400', 'D3300', 'D3200', 'D90', 'D700',
    'COOLPIX P1000', 'COOLPIX P950', 'COOLPIX P900', 'COOLPIX P7800', 'COOLPIX B700',
    'COOLPIX P610', 'COOLPIX P600', 'COOLPIX A1000', 'COOLPIX B500',
  ],
  sony: [
    'ILCE-1', 'ILCE-1M2', 'ILCE-9', 'ILCE-9M2', 'ILCE-9M3', 'α1', 'α9', 'α9 II', 'α9 III',
    'ILCE-7M2', 'ILCE-7M3', 'ILCE-7M4', 'ILCE-7C', 'ILCE-7CM2', 'ILCE-7SM2', 'ILCE-7SM3',
    'ILCE-7RM2', 'ILCE-7RM3', 'ILCE-7RM4', 'ILCE-7RM5',
    'α7 II', 'α7 III', 'α7 IV', 'α7C', 'α7C II', 'α7S II', 'α7S III',
    'α7R II', 'α7R III', 'α7R IV', 'α7R V', 'α7R V',
    'ILCE-6000', 'ILCE-6100', 'ILCE-6300', 'ILCE-6400', 'ILCE-6500', 'ILCE-6600', 'ILCE-6700',
    'α6000', 'α6100', 'α6300', 'α6400', 'α6500', 'α6600', 'α6700',
    'ILCE-5000', 'ILCE-5100', 'ILCE-3000', 'ILCE-3500',
    'ZV-E1', 'ZV-E10', 'ZV-E10 II', 'ZV-1', 'ZV-1 II',
    'DSC-RX100', 'DSC-RX100M2', 'DSC-RX100M3', 'DSC-RX100M4', 'DSC-RX100M5', 'DSC-RX100M6', 'DSC-RX100M7',
    'DSC-RX10', 'DSC-RX10M2', 'DSC-RX10M3', 'DSC-RX10M4',
    'DSC-W800', 'DSC-W830', 'DSC-HX99', 'DSC-HX400V',
  ],
  fujifilm: [
    'GFX 100', 'GFX 100 II', 'GFX 100S', 'GFX 100S II', 'GFX 100 II', 'GFX 100C',
    'GFX 50S', 'GFX 50S II', 'GFX 50R', 'GFX 50S', 'GFX 100',
    'X-H2', 'X-H2S', 'X-H1', 'X-T5', 'X-T4', 'X-T3', 'X-T2', 'X-T1',
    'X-T50', 'X-T30', 'X-T30 II', 'X-T20', 'X-T10', 'X-T200', 'X-T100',
    'X-S20', 'X-S10', 'X-E4', 'X-E3', 'X-E2', 'X-E2S', 'X-Pro3', 'X-Pro2', 'X-Pro1',
    'X100V', 'X100VI', 'X100F', 'X100T', 'X100S', 'X100',
    'X-A7', 'X-A5', 'X-A3', 'X-A10', 'X-A2', 'X-A1', 'X-M5', 'XF10',
    'FinePix X100', 'FinePix S1', 'FinePix S5 Pro', 'FinePix S3 Pro',
  ],
  lumix: [
    'DC-S1', 'DC-S1R', 'DC-S1H', 'DC-S5', 'DC-S5M2', 'DC-S5M2X', 'DC-S9',
    'DC-G9', 'DC-G9M2', 'DC-GH5', 'DC-GH5S', 'DC-GH6', 'DC-GH7', 'DC-G100',
    'DC-GX9', 'DC-GX85', 'DC-LX100M2', 'DC-LX100', 'DC-ZS200', 'DC-ZS100',
    'DC-TZ90', 'DC-TZ95', 'DC-FZ1000M2', 'DC-FZ80', 'DC-FZ82',
    'DMC-GH4', 'DMC-GH3', 'DMC-G7', 'DMC-GX8', 'DMC-GX80', 'DMC-GX85',
    'DMC-FZ2500', 'DMC-FZ1000', 'DMC-LX100', 'DMC-LX10', 'DMC-LX15',
  ],
  leica: [
    'M11', 'M11-P', 'M11 Monochrom', 'M10', 'M10-R', 'M10-P', 'M10 Monochrom',
    'M9', 'M9-P', 'M8', 'M8.2', 'M7', 'M6', 'Q3', 'Q2', 'Q2 Monochrom', 'Q', 'Q-P',
    'SL3', 'SL2', 'SL2-S', 'SL', 'CL', 'TL2', 'TL', 'T', 'S3', 'S2', 'S',
    'D-Lux 8', 'D-Lux 7', 'D-Lux 6', 'V-Lux 5', 'V-Lux 4', 'C-Lux', 'X2', 'X Vario',
  ],
  hasselblad: [
    'X2D 100C', 'X1D II 50C', 'X1D-50c', 'X1D', '907X 50C',
    '907X & CFV 100C', '907X & CFV 50C', 'H6D-100c', 'H6D-50c', 'H5D-50c',
    'H4D-50', 'H4D-40', 'H3DII-50', 'CFV 100C', 'CFV II 50C', '500C/M', '503CW', 'XPan',
  ],
  phaseone: [
    'IQ4 150MP', 'IQ4 100MP', 'IQ4 100MP Trichromatic', 'IQ3 100MP', 'IQ3 100MP Trichromatic',
    'IQ3 80MP', 'IQ2 80MP', 'IQ1 100MP', 'IQ1 80MP', 'XF IQ4 150MP', 'XF IQ4 100MP',
    'XF 150MP', 'XF 100MP', 'XF', '645DF', '645DF+', '645AF',
  ],
  dji: [
    'Mavic 3', 'Mavic 3 Pro', 'Mavic 3 Classic', 'Mavic 3 Cine', 'Mavic 2 Pro', 'Mavic 2 Zoom',
    'Mavic Air 2', 'Mavic Air 2S', 'Mavic Mini', 'Mavic Mini 2', 'Mavic Mini 3', 'Mavic Mini 3 Pro',
    'Mavic Mini 4 Pro', 'Air 2', 'Air 2S', 'Air 3', 'Air 3S',
    'Phantom 4', 'Phantom 4 Pro', 'Phantom 4 Pro V2', 'Phantom 3 Professional',
    'Inspire 1', 'Inspire 2', 'Inspire 3', 'Matrice 30', 'Matrice 300', 'Avata', 'Avata 2',
    'DJI Neo', 'Mini 2', 'Mini 3', 'Mini 3 Pro', 'Mini 4K',
  ],
  osmo: [
    'Osmo Action', 'Osmo Action 3', 'Osmo Action 4', 'Osmo Action 5 Pro',
    'Osmo Pocket', 'Osmo Pocket 2', 'Osmo Pocket 3', 'Osmo Mobile', 'Osmo Mobile 2',
    'Osmo Mobile 3', 'Osmo Mobile 4', 'Osmo Mobile 6', 'Osmo Mobile 7', 'Osmo 360',
  ],
  insta360: [
    'ONE R', 'ONE RS', 'ONE X', 'ONE X2', 'ONE X3', 'ONE X4', 'GO', 'GO 2',
    'GO 3', 'GO 3S', 'GO 4', 'Ace', 'Ace Pro', 'Ace Pro 2', 'Nano', 'Nano S',
    'Sphere', 'Pro 2', 'Titan', 'ONE RS 1-inch 360', 'X3', 'X4',
  ],
  gopro: [
    'HERO', 'HERO2', 'HERO3', 'HERO3+', 'HERO4 Black', 'HERO4 Silver', 'HERO4 Session',
    'HERO5 Black', 'HERO5 Session', 'HERO6 Black', 'HERO7 Black', 'HERO7 Silver', 'HERO8 Black',
    'HERO9 Black', 'HERO10 Black', 'HERO11 Black', 'HERO12 Black', 'HERO13 Black',
    'HERO11 Black Mini', 'HERO12 Black Creator Edition', 'MAX', 'MAX 2', 'Fusion', 'Session',
  ],
  apple: [
    'iPhone 16 Pro Max', 'iPhone 16 Pro', 'iPhone 16 Plus', 'iPhone 16', 'iPhone 16e',
    'iPhone 15 Pro Max', 'iPhone 15 Pro', 'iPhone 15 Plus', 'iPhone 15',
    'iPhone 14 Pro Max', 'iPhone 14 Pro', 'iPhone 14 Plus', 'iPhone 14',
    'iPhone 13 Pro Max', 'iPhone 13 Pro', 'iPhone 13 mini', 'iPhone 13',
    'iPhone 12 Pro Max', 'iPhone 12 Pro', 'iPhone 12 mini', 'iPhone 12',
    'iPhone 11 Pro Max', 'iPhone 11 Pro', 'iPhone 11', 'iPhone XS Max', 'iPhone XS', 'iPhone XR',
    'iPhone X', 'iPhone 8 Plus', 'iPhone 8', 'iPhone 7 Plus', 'iPhone 7',
    'iPhone SE (3rd generation)', 'iPhone SE (2nd generation)', 'iPhone SE',
    'iPad Pro', 'iPad Air', 'iPad', 'iPad mini',
  ],
  xiaomi: [
    'Xiaomi 15 Ultra', 'Xiaomi 15 Pro', 'Xiaomi 15S Pro', 'Xiaomi 15', 'Xiaomi 14 Ultra', 'Xiaomi 14 Pro', 'Xiaomi 14',
    'Xiaomi 13 Ultra', 'Xiaomi 13 Pro', 'Xiaomi 13', 'Xiaomi 12S Ultra', 'Xiaomi 12 Pro', 'Xiaomi 12',
    'Xiaomi 11 Ultra', 'Xiaomi 11 Pro', 'Xiaomi 11', 'Xiaomi 10 Pro', 'Xiaomi 10', 'Xiaomi 9', 'Xiaomi 8',
    'Redmi K80 Pro', 'Redmi K80', 'Redmi K70 Pro', 'Redmi K70', 'Redmi K60 Pro', 'Redmi K60',
    'Redmi K50', 'Redmi K40', 'Redmi Note 14 Pro', 'Redmi Note 13 Pro', 'Redmi Note 12', 'Redmi Note 11',
    'POCO F6 Pro', 'POCO F6', 'POCO F5', 'POCO X6 Pro', 'POCO X6', 'POCO M6',
  ],
  huawei: [
    'HUAWEI Pura 80 Ultra', 'HUAWEI Pura 80 Pro', 'HUAWEI Pura 80', 'HUAWEI Pura 70 Ultra', 'HUAWEI Pura 70 Pro', 'HUAWEI Pura 70',
    'HUAWEI P60 Pro', 'HUAWEI P60', 'HUAWEI P50 Pro', 'HUAWEI P50', 'HUAWEI P40 Pro', 'HUAWEI P40', 'HUAWEI P30 Pro', 'HUAWEI P30',
    'HUAWEI Mate 70 Pro', 'HUAWEI Mate 70', 'HUAWEI Mate 60 Pro', 'HUAWEI Mate 60', 'HUAWEI Mate 50 Pro', 'HUAWEI Mate 40 Pro', 'HUAWEI Mate 30 Pro',
    'HUAWEI Mate XT', 'HUAWEI Mate X5', 'HUAWEI Mate X3', 'HUAWEI Nova 13', 'HUAWEI Nova 12', 'HUAWEI Nova 11', 'HUAWEI Nova 10',
  ],
  honor: [
    'HONOR Magic7 Pro', 'HONOR Magic7', 'HONOR Magic6 Pro', 'HONOR Magic6', 'HONOR Magic5 Pro', 'HONOR Magic5',
    'HONOR Magic4 Pro', 'HONOR Magic4', 'HONOR Magic V3', 'HONOR Magic V2', 'HONOR Magic Vs',
    'HONOR 200 Pro', 'HONOR 200', 'HONOR 100 Pro', 'HONOR 100', 'HONOR 90 Pro', 'HONOR 90', 'HONOR 80', 'HONOR 70',
    'HONOR X9', 'HONOR X8', 'HONOR X7', 'HONOR X6',
  ],
  oppo: [
    'OPPO Find X8 Ultra', 'OPPO Find X8 Pro', 'OPPO Find X8', 'OPPO Find X7 Ultra', 'OPPO Find X7', 'OPPO Find X6 Pro', 'OPPO Find X6',
    'OPPO Find N5', 'OPPO Find N3', 'OPPO Find N2', 'OPPO Reno 13 Pro', 'OPPO Reno 13', 'OPPO Reno 12 Pro', 'OPPO Reno 12',
    'OPPO Reno 11 Pro', 'OPPO Reno 11', 'OPPO Reno 10', 'OPPO Reno 9', 'OPPO Reno 8', 'OPPO Reno 7', 'OPPO Reno 6', 'OPPO Reno 5',
    'OPPO A5 Pro', 'OPPO A3', 'OPPO A2',
  ],
  vivo: [
    'vivo X200 Ultra', 'vivo X200 Pro', 'vivo X200', 'vivo X100 Ultra', 'vivo X100 Pro', 'vivo X100',
    'vivo X90 Pro', 'vivo X90', 'vivo X80 Pro', 'vivo X80', 'vivo X70 Pro', 'vivo X70', 'vivo X60 Pro', 'vivo X60',
    'vivo S20 Pro', 'vivo S20', 'vivo S19 Pro', 'vivo S19', 'vivo S18', 'vivo S17', 'vivo S16',
    'vivo Y300 Pro', 'vivo Y200', 'vivo Y100', 'vivo Y78',
  ],
  oneplus: [
    'OnePlus 13', 'OnePlus 12', 'OnePlus 11', 'OnePlus 10 Pro', 'OnePlus 10T', 'OnePlus 9 Pro', 'OnePlus 9',
    'OnePlus 8 Pro', 'OnePlus 8', 'OnePlus 7 Pro', 'OnePlus 7', 'OnePlus 6', 'OnePlus 6T', 'OnePlus 5', 'OnePlus 5T',
    'OnePlus Nord 4', 'OnePlus Nord 3', 'OnePlus Nord 2', 'OnePlus Nord CE 4', 'OnePlus Nord CE 3', 'OnePlus Nord CE 2',
  ],
  realme: [
    'realme GT 7 Pro', 'realme GT 7', 'realme GT 6', 'realme GT 5', 'realme GT 4', 'realme GT 3', 'realme GT 2',
    'realme GT Neo 6', 'realme GT Neo 5', 'realme GT Neo 3', 'realme GT Neo 2', 'realme GT Neo',
    'realme 13 Pro+', 'realme 13 Pro', 'realme 12 Pro+', 'realme 12 Pro', 'realme 11 Pro+', 'realme 11 Pro',
    'realme 10 Pro+', 'realme 10 Pro', 'realme 9 Pro+', 'realme 9 Pro', 'realme C67', 'realme Narzo 70',
  ],
  samsung: [
    'Galaxy S25 Ultra', 'Galaxy S25+', 'Galaxy S25', 'Galaxy S24 Ultra', 'Galaxy S24+', 'Galaxy S24',
    'Galaxy S23 Ultra', 'Galaxy S23+', 'Galaxy S23', 'Galaxy S22 Ultra', 'Galaxy S22+', 'Galaxy S22',
    'Galaxy S21 Ultra', 'Galaxy S21+', 'Galaxy S21', 'Galaxy S20 Ultra', 'Galaxy S20+', 'Galaxy S20',
    'Galaxy S10', 'Galaxy S10+', 'Galaxy S10e', 'Galaxy S9', 'Galaxy S9+', 'Galaxy Note20 Ultra', 'Galaxy Note20',
    'Galaxy Note10', 'Galaxy Note10+', 'Galaxy Note9', 'Galaxy Z Fold6', 'Galaxy Z Fold5', 'Galaxy Z Fold4', 'Galaxy Z Fold3',
    'Galaxy Z Flip6', 'Galaxy Z Flip5', 'Galaxy Z Flip4', 'Galaxy Z Flip3', 'Galaxy A55', 'Galaxy A54', 'Galaxy A53',
    'Galaxy A52', 'Galaxy A34', 'Galaxy A14', 'Galaxy M54',
  ],
  meizu: [
    'MEIZU 21', 'MEIZU 21 Pro', 'MEIZU 20', 'MEIZU 20 Pro', 'MEIZU 18', 'MEIZU 18 Pro', 'MEIZU 17', 'MEIZU 17 Pro',
    'MEIZU 16s', 'MEIZU 16', 'MEIZU 15', 'MEIZU Note 21', 'MEIZU Note 20', 'MEIZU Note 9', 'MEIZU Note 8',
    'MEIZU Pro 7', 'MEIZU Pro 6', 'MEIZU 21 Note',
  ],
  iqoo: [
    'iQOO 13', 'iQOO 12', 'iQOO 11', 'iQOO 10', 'iQOO 9', 'iQOO 8', 'iQOO 7', 'iQOO 5',
    'iQOO Neo10 Pro', 'iQOO Neo10', 'iQOO Neo9 Pro', 'iQOO Neo9', 'iQOO Neo8', 'iQOO Neo7', 'iQOO Neo6',
    'iQOO Z9', 'iQOO Z8', 'iQOO Z7', 'iQOO Z6', 'iQOO Z9 Turbo',
  ],
};

/**
 * Raw model codes reported by cameras → the retail/marketing model name that
 * users expect to see in the "机型" field. Arranged by the brand used for
 * display, so the same table can also generate prefixed aliases.
 */
export const BUILTIN_MODEL_NAMES = {
  lumix: {
    'DC-S1': 'S1', 'DC-S1R': 'S1R', 'DC-S1H': 'S1H', 'DC-S5': 'S5',
    'DC-S5M2': 'S5 II', 'DC-S5M2X': 'S5 IIX', 'DC-S9': 'S9',
    'DC-G9': 'G9', 'DC-G9M2': 'G9 II', 'DC-GH5': 'GH5', 'DC-GH5S': 'GH5S',
    'DC-GH6': 'GH6', 'DC-GH7': 'GH7', 'DC-G97': 'G97', 'DC-G100': 'G100',
    'DC-GX9': 'GX9', 'DC-GX85': 'GX85', 'DC-LX100M2': 'LX100 II', 'DC-LX100': 'LX100',
    'DC-ZS200': 'ZS200', 'DC-ZS100': 'ZS100', 'DC-TZ90': 'TZ90', 'DC-TZ95': 'TZ95',
    'DC-FZ1000M2': 'FZ1000 II', 'DC-FZ80': 'FZ80', 'DC-FZ82': 'FZ82',
    'DMC-GH4': 'GH4', 'DMC-GH3': 'GH3', 'DMC-G7': 'G7', 'DMC-GX8': 'GX8',
    'DMC-GX80': 'GX80', 'DMC-GX85': 'GX85', 'DMC-FZ2500': 'FZ2500',
    'DMC-FZ1000': 'FZ1000', 'DMC-LX100': 'LX100', 'DMC-LX10': 'LX10', 'DMC-LX15': 'LX15',
  },
  sony: {
    'ILCE-1': 'α1', 'ILCE-1M2': 'α1 II', 'ILCE-9': 'α9', 'ILCE-9M2': 'α9 II', 'ILCE-9M3': 'α9 III',
    'ILCE-7M2': 'α7 II', 'ILCE-7M3': 'α7 III', 'ILCE-7M4': 'α7 IV',
    'ILCE-7C': 'α7C', 'ILCE-7CM2': 'α7C II', 'ILCE-7SM2': 'α7S II', 'ILCE-7SM3': 'α7S III',
    'ILCE-7RM2': 'α7R II', 'ILCE-7RM3': 'α7R III', 'ILCE-7RM4': 'α7R IV', 'ILCE-7RM5': 'α7R V',
    'ILCE-6000': 'α6000', 'ILCE-6100': 'α6100', 'ILCE-6300': 'α6300', 'ILCE-6400': 'α6400',
    'ILCE-6500': 'α6500', 'ILCE-6600': 'α6600', 'ILCE-6700': 'α6700',
    'ILCE-5000': 'α5000', 'ILCE-5100': 'α5100', 'ILCE-3000': 'α3000', 'ILCE-3500': 'α3500',
    'DSC-RX100': 'RX100', 'DSC-RX100M2': 'RX100 II', 'DSC-RX100M3': 'RX100 III',
    'DSC-RX100M4': 'RX100 IV', 'DSC-RX100M5': 'RX100 V', 'DSC-RX100M6': 'RX100 VI',
    'DSC-RX100M7': 'RX100 VII',
    'DSC-RX10': 'RX10', 'DSC-RX10M2': 'RX10 II', 'DSC-RX10M3': 'RX10 III', 'DSC-RX10M4': 'RX10 IV',
    'DSC-W800': 'W800', 'DSC-W830': 'W830', 'DSC-HX99': 'HX99', 'DSC-HX400V': 'HX400V',
  },
  nikon: {
    'Z 9': 'Z9', 'Z 8': 'Z8', 'Z 7': 'Z7', 'Z 7II': 'Z7 II', 'Z 7 II': 'Z7 II', 'Z 7_2': 'Z7 II',
    'Z 6': 'Z6', 'Z 6II': 'Z6 II', 'Z 6 II': 'Z6 II', 'Z 6_2': 'Z6 II',
    'Z 5': 'Z5', 'Z 50': 'Z50', 'Z 30': 'Z30', 'Z fc': 'Zfc', 'Z f': 'Zf', 'Z 50II': 'Z50 II',
  },
  fujifilm: {
    'FinePix X100': 'X100', 'FinePix S1': 'S1', 'FinePix S5 Pro': 'S5 Pro',
    'FinePix S3 Pro': 'S3 Pro',
  },
  dji: {
    'DJI Neo': 'Neo',
  },
  insta360: {
    'IAC1.PHOTO_NORMAL': 'Ace',
    'IAC2.PHOTO_NORMAL': 'Ace Pro',
    'IAC3.PHOTO_NORMAL': 'Ace Pro 2',
    'IAC4.PHOTO_NORMAL': 'Ace Pro 3',
    'DLC4.PHOTO_NORMAL': 'X4',
    'GO3.PHOTO_NORMAL': 'GO 3',
  },
};

const BUILTIN_BRAND_PREFIXES = {
  canon: 'Canon', nikon: 'Nikon', sony: 'Sony', fujifilm: 'Fujifilm', lumix: 'Lumix',
  leica: 'Leica', hasselblad: 'Hasselblad', phaseone: 'Phase One', dji: 'DJI', osmo: 'Osmo Action',
  insta360: 'Insta360', gopro: 'GoPro', apple: 'Apple', xiaomi: 'Xiaomi', huawei: 'HUAWEI',
  honor: 'HONOR', oppo: 'OPPO', vivo: 'vivo', oneplus: 'OnePlus', realme: 'realme',
  samsung: 'Samsung', meizu: 'MEIZU', iqoo: 'iQOO',
};

// Phones generally report Make + retail model already, so they do not need
// synthetic model display mappings. Insta360 is handled by the raw-code
// exceptions in BUILTIN_MODEL_NAMES instead of its retail-name list.
const PHONE_BRAND_IDS = new Set([
  'apple', 'xiaomi', 'huawei', 'honor', 'oppo', 'vivo', 'oneplus', 'realme',
  'samsung', 'meizu', 'iqoo',
]);
const NO_PREFIX_MODEL_DISPLAY_BRANDS = new Set([...PHONE_BRAND_IDS, 'insta360']);

const BUILTIN_BRAND_ALIASES = {
  Canon: 'Canon', 'Canon Inc.': 'Canon', 'Canon Corporation': 'Canon', '佳能': 'Canon',
  Nikon: 'Nikon', 'Nikon Corporation': 'Nikon', '尼康': 'Nikon',
  Sony: 'Sony', 'Sony Corporation': 'Sony', '索尼': 'Sony',
  Fujifilm: 'Fujifilm', 'FUJIFILM Corporation': 'Fujifilm', '富士': 'Fujifilm',
  Panasonic: 'Lumix', 'Panasonic Corporation': 'Lumix', '松下': 'Lumix',
  Lumix: 'Lumix',
  Leica: 'Leica', 'Leica Camera AG': 'Leica', '徕卡': 'Leica',
  Hasselblad: 'Hasselblad', 'Hasselblad AB': 'Hasselblad', '哈苏': 'Hasselblad',
  'Phase One': 'Phase One', '飞思': 'Phase One',
  DJI: 'DJI', '大疆': 'DJI', Osmo: 'Osmo Action',
  Insta360: 'Insta360', '影石': 'Insta360',
  GoPro: 'GoPro',
  Apple: 'Apple', 'Apple Inc.': 'Apple',
  Xiaomi: 'Xiaomi', 小米: 'Xiaomi',
  HUAWEI: 'HUAWEI', Huawei: 'HUAWEI', '华为': 'HUAWEI',
  HONOR: 'HONOR', Honor: 'HONOR', '荣耀': 'HONOR',
  OPPO: 'OPPO',
  vivo: 'vivo',
  OnePlus: 'OnePlus',
  realme: 'realme',
  Samsung: 'Samsung', 'Samsung Electronics': 'Samsung', '三星': 'Samsung',
  MEIZU: 'MEIZU', Meizu: 'MEIZU', '魅族': 'MEIZU',
  iQOO: 'iQOO',
};

export function normalizeModelMappingKey(value) {
  return String(value ?? '')
    .replace(/\u00a0/g, ' ')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function modelCandidates(make, model, baseModel = '', includeMake = true) {
  const makeKey = normalizeModelMappingKey(make);
  const modelKey = normalizeModelMappingKey(model);
  const baseKey = normalizeModelMappingKey(baseModel);
  const candidates = new Set();
  if (includeMake && makeKey) candidates.add(makeKey);
  if (modelKey) candidates.add(modelKey);
  if (baseKey) candidates.add(baseKey);
  if (makeKey && modelKey) {
    candidates.add(`${makeKey} ${modelKey}`);
    if (modelKey.startsWith(`${makeKey} `)) {
      const stripped = modelKey.slice(makeKey.length + 1).trim();
      if (stripped) candidates.add(stripped);
    }
  }
  return candidates;
}

/* Internal fallback for brand detection when Make is missing or generic. */
const BUILTIN_MODEL_BRAND_MAP = new Map();
for (const [brandId, models] of Object.entries(BUILTIN_MODEL_BRANDS)) {
  const brand = BUILTIN_BRAND_PREFIXES[brandId];
  if (!brand) continue;
  for (const model of models) {
    const key = normalizeModelMappingKey(model);
    if (!key) continue;
    if (!BUILTIN_MODEL_BRAND_MAP.has(key)) BUILTIN_MODEL_BRAND_MAP.set(key, brand);
    const prefixed = normalizeModelMappingKey(`${brand} ${model}`);
    if (!BUILTIN_MODEL_BRAND_MAP.has(prefixed)) BUILTIN_MODEL_BRAND_MAP.set(prefixed, brand);
  }
}

/* Brand display mapping: original manufacturer/brand → displayed brand name. */
const BUILTIN_BRAND_DISPLAY_MAP = new Map();
const BUILTIN_BRAND_DISPLAY_ENTRIES = new Map();
for (const [alias, brand] of Object.entries(BUILTIN_BRAND_ALIASES)) {
  const key = normalizeModelMappingKey(alias);
  if (!key || !brand || key === normalizeModelMappingKey(brand)) continue;
  if (!BUILTIN_BRAND_DISPLAY_MAP.has(key)) BUILTIN_BRAND_DISPLAY_MAP.set(key, brand);
  if (!BUILTIN_BRAND_DISPLAY_ENTRIES.has(key)) {
    BUILTIN_BRAND_DISPLAY_ENTRIES.set(key, { key, source: alias, target: brand });
  }
}

/* Model display mapping: raw model code → retail/marketing model name. */
const BUILTIN_MODEL_DISPLAY_MAP = new Map();
const BUILTIN_MODEL_DISPLAY_ENTRIES = new Map();

function registerModelDisplay(source, target, canonical = true) {
  const key = normalizeModelMappingKey(source);
  if (!key || !target || key === normalizeModelMappingKey(target)) return;
  if (!BUILTIN_MODEL_DISPLAY_MAP.has(key)) BUILTIN_MODEL_DISPLAY_MAP.set(key, target);
  if (canonical && !BUILTIN_MODEL_DISPLAY_ENTRIES.has(key)) {
    BUILTIN_MODEL_DISPLAY_ENTRIES.set(key, { key, source: String(source), target });
  }
}

function registerModelWithPrefixes(brandId, source, target) {
  registerModelDisplay(source, target, true);
  if (NO_PREFIX_MODEL_DISPLAY_BRANDS.has(brandId)) return;
  const prefix = BUILTIN_BRAND_PREFIXES[brandId] || '';
  if (
    prefix &&
    source.toLowerCase() !== target.toLowerCase() &&
    !source.toLowerCase().startsWith(`${prefix.toLowerCase()} `)
  ) {
    registerModelDisplay(`${prefix} ${source}`, target, true);
  }
}

function displayTargetFor(brandId, source, target = source) {
  return brandId === 'sony' ? String(target).replace(/^α/, 'A') : target;
}

for (const [brandId, names] of Object.entries(BUILTIN_MODEL_NAMES)) {
  for (const [source, target] of Object.entries(names)) {
    registerModelWithPrefixes(brandId, source, displayTargetFor(brandId, source, target));
  }
}

for (const [brandId, models] of Object.entries(BUILTIN_MODEL_BRANDS)) {
  if (NO_PREFIX_MODEL_DISPLAY_BRANDS.has(brandId)) continue;
  const prefix = BUILTIN_BRAND_PREFIXES[brandId] || '';
  const names = BUILTIN_MODEL_NAMES[brandId] || {};
  for (const model of models) {
    const target = displayTargetFor(brandId, model, names[model] || model);
    if (target !== model) registerModelDisplay(model, target, true);
    if (
      prefix &&
      !model.toLowerCase().startsWith(`${prefix.toLowerCase()} `)
    ) {
      registerModelDisplay(`${prefix} ${model}`, target, true);
    }
  }
}

let customBrandMappings = new Map();
let customModelMappings = new Map();

function recordTarget(record) {
  return String(
    record?.target ??
      record?.brandName ??
      record?.brand ??
      record?.modelName ??
      record?.brandId ??
      '',
  ).trim();
}

export function setCustomBrandMappings(records) {
  const nextBrand = new Map();
  const nextModel = new Map();
  for (const record of Array.isArray(records) ? records : []) {
    const source = normalizeModelMappingKey(record?.source ?? record?.key);
    const target = recordTarget(record);
    if (!source || !target) continue;
    if (record?.type === 'model') {
      const scope = normalizeModelMappingKey(
        record?.scope ?? record?.manufacturer ?? record?.brandScope ?? '',
      );
      nextModel.set(`${scope || '*'}:${source}`, target);
    } else {
      nextBrand.set(source, target);
    }
  }
  customBrandMappings = nextBrand;
  customModelMappings = nextModel;
}

export function customBrandNameForModel(make, model, baseModel = '') {
  for (const key of modelCandidates(make, model, baseModel)) {
    const brand = customBrandMappings.get(key);
    if (brand) return brand;
  }
  return null;
}

export function customModelDisplayNameForModel(
  make,
  model,
  baseModel = '',
  brandName = '',
  brandId = '',
) {
  const sources = [...modelCandidates(make, model, baseModel, false)];
  const scopes = [];
  for (const scope of [brandName, brandId, make]) {
    const key = normalizeModelMappingKey(scope);
    if (key && !scopes.includes(key)) scopes.push(key);
  }
  for (const scope of scopes) {
    for (const source of sources) {
      const name = customModelMappings.get(`${scope}:${source}`);
      if (name) return name;
    }
  }
  for (const source of sources) {
    const name = customModelMappings.get(`*:${source}`);
    if (name) return name;
  }
  return null;
}

export function builtinBrandDisplayNameForModel(make, model) {
  for (const key of modelCandidates(make, model)) {
    const brand = BUILTIN_BRAND_DISPLAY_MAP.get(key);
    if (brand) return brand;
  }
  return null;
}

export function builtinBrandDisplayNameForSource(source) {
  return BUILTIN_BRAND_DISPLAY_MAP.get(normalizeModelMappingKey(source)) || null;
}

export function builtinModelDisplayNameForModel(make, model, baseModel = '') {
  for (const key of modelCandidates(make, model, baseModel, false)) {
    const name = BUILTIN_MODEL_DISPLAY_MAP.get(key);
    if (name) return name;
  }
  return null;
}

export function builtinModelDisplayNameForSource(source) {
  return BUILTIN_MODEL_DISPLAY_MAP.get(normalizeModelMappingKey(source)) || null;
}

export function listBuiltinBrandMappings() {
  return [...BUILTIN_BRAND_DISPLAY_ENTRIES.values()].sort((a, b) =>
    a.source.localeCompare(b.source, undefined, { numeric: true }),
  );
}

export function listBuiltinModelMappings() {
  return [...BUILTIN_MODEL_DISPLAY_ENTRIES.values()].sort((a, b) =>
    a.source.localeCompare(b.source, undefined, { numeric: true }),
  );
}

export function builtinBrandMappingCount() {
  return BUILTIN_BRAND_DISPLAY_ENTRIES.size;
}

export function builtinModelMappingCount() {
  return BUILTIN_MODEL_DISPLAY_ENTRIES.size;
}

export function builtinBrandNameForModel(make, model) {
  for (const key of modelCandidates(make, model)) {
    const brand = BUILTIN_MODEL_BRAND_MAP.get(key);
    if (brand) return brand;
  }
  return null;
}

export function builtinBrandNameForSource(source) {
  return BUILTIN_MODEL_BRAND_MAP.get(normalizeModelMappingKey(source)) || null;
}

export function customBrandMappingMap() {
  return new Map(customBrandMappings);
}

export function customModelMappingMap() {
  return new Map(customModelMappings);
}
