export const UI_TEXT = {
  en: {
    releaseMethods: 'Research figures', archiveNotice: 'The live map uses a different release.', archiveOpen: 'Open the archived results', ringCompareLink: 'Compare rings',
    ringComparisonTitle: 'Compare the ring roads', ringComparisonSub: 'Compare density by study area, using the road categories selected in Layers & filters.',
    ringInside: 'Inside rings', ringBetween: 'Between rings', ringAreaHead: 'Area (km²)', ringRoadHead: 'Roads (km)', ringDensityHead: 'Density (km/km²)',
    insideRingHelp: 'Each ring includes the rings inside it. Do not add these totals.', betweenRingHelp: 'Each belt includes only the area and roads between the named boundaries. The first row is the area inside 60 m.',
    ringFirst: 'Inside 60 m', ring100Belt: '60–100 m', ring120Belt: '100–120 m', ring150Belt: '120–150 m (modeled)',
    ringAll: 'Inside {ring}', ringMap: 'Outline on map', ringMapLabel: 'Outlined: {ring}', ringClear: 'Remove outline',
    ringMapNote: 'Outline only. The map totals and cells still use the selected study boundary.',
    ringModelNote: 'The 150 m result uses an assumed closure. The dashed line is not counted as a road.',
    ringCsv: 'Download comparison CSV', ringResearchResults: 'Paper results and settings', ringMapError: 'The outline was not loaded. The comparison values are still available.',
    zone_erbil: '120 m Ring Road zone',
    zone_central: 'Citadel · 2.5 km',
    zone_ring60: '60 m · Kurdistan Street',
    zone_ring100: '100 m · Peshawa Qazi',
    zone_ring150: '150 m · Modeled closure',
    focus_ring60: '60 m',
    focus_ring100: '100 m',
    focus_erbil: '120 m',
    focus_ring150: '150 m (modeled)',
    useFocusZone: 'Use whole study area',
    modeledClosureLegend: 'Dashed line: modeled boundary closure',
    modeledBoundaryNote: 'The dashed segment encloses the study area. It is not a road and contributes no road length.',
    modeledResultsNote: 'This result uses the modeled 150 m boundary. The modeled line is never counted as road length.',
    mappedBoundary: 'Mapped ring',
    modeledBoundary: 'Mapped arc + modeled closure',
    modeledArcFile: 'Modeled 150 m closure (GeoJSON)',
    modeledArcFileSub: 'Hypothetical line for delimiting the study area only; not a road.',
    ringsTab: 'Ring boundaries',
    ringsTitle: 'Compare the ring interiors',
    ringsHelp: 'The boundaries are cumulative and overlap. Do not add these totals. The road names refer to their nominal widths, not their radii.',
    ringsScenario: 'Only the 150 m ring uses a hypothetical closure. Changing its shape can change the area and density; it does not create new mapped roads.',
    boundaryMethod: 'Boundary method',
    layerHint: 'Use Layers & filters to change street names, grid lines and road categories.',
    displayLayers: 'Map layers',
    advancedFilters: 'Road categories & display settings',
    streetNameHelp: 'On by default. Zoom in to see more mapped street names.',
    checkingEngine: 'Checking for the local engine…',
    localEngineLabel: 'Open-source download',
    localEngineTitle: 'Run Detailed Analysis on your computer',
    localEngineSummary: 'The download includes the Python engine and the Erbil road data. Use it to draw a boundary, measure road density, and export maps and results. No account or API key is needed.',
    engineDownload: 'Download project ZIP',
    engineRepository: 'View source on GitHub',
    manualEngineTitle: 'Set up manually',
    engineInstall: 'Install',
    enginePythonVersion: 'Python 3.11 or newer',
    engineExtract: ', then extract the ZIP.',
    engineRunWindows: 'On Windows, double-click',
    engineRunUnix: 'On macOS or Linux, open a terminal in the extracted folder and run',
    engineOpenLocal: 'Keep the terminal open. Open the address it prints to start Detailed Analysis.',
    engineFirstRun: 'The first run needs internet to install the GIS packages. After setup, analysis works offline with the bundled data.',
    engineManualGuide: 'Read the setup and analysis guide',
    agentEngineTitle: 'Set up with an AI assistant',
    engineAgentInstructions: 'Open the extracted folder in your coding assistant and ask it to follow the agent guide. In a regular chat, paste the guide’s prompt and run the commands it gives you on your computer.',
    engineAgentGuide: 'Open the AI setup guide',
    getLocalEngine: 'Get the open-source GIS engine',
    sortInventory: 'Sort roads',
    viewResults: 'View results',
    lengthDescending: 'Longest first',
    lengthAscending: 'Shortest first',
    nameAscending: 'Name A–Z',
    nameDescending: 'Name Z–A',
    researchLabel: 'Research atlas · Erbil, Iraq',
    headline: 'Road density in Erbil',
    intro: 'A GIS study of how mapped roads are distributed across Erbil. Compare study areas, grid sizes and road categories.',
    brand: 'Erbil Road Atlas',
    brandSub: 'ROAD DENSITY RESEARCH',
    researchBy: 'Research by',
    supervisedBy: 'Supervised by',
    college: 'College of Engineering',
    university: 'Salahaddin University–Erbil',
    welcome: 'About this study',
    welcomeTitle: 'Research on road density in Erbil',
    welcomeDesc: 'This atlas measures mapped motor-road length per square kilometre. Explore the maps, compare 250 m to 1 km grids, and see how the results were calculated.',
    welcomeEnter: 'Open the atlas',
    welcomeFigures: 'See the research figures and charts',
    welcomeEnterDetail: 'Open detailed analysis',
    plateTitle: 'Study area · Inside the 120 m Ring Road',
    collegeEmblem: 'Emblem of the College of Engineering, Salahaddin University–Erbil',
    mapSection: 'Study map',
    dashboard: 'Overview',
    detailTitle: 'Detailed road analysis',
    detailIntro: 'Choose a grid cell or draw an area. Measure the roads inside it and inspect the underlying data.',
    detailEyebrow: 'Research atlas · Custom analysis',
    mapInstruction: 'Select a cell. Drag to pan; focus the map to zoom with the wheel.',
    mapInstructionTouch: 'Tap a cell to inspect it.',
    mapMoving: 'Drag to pan or pinch to zoom. Select Done to return to page scrolling.',
    moveMap: 'Move map',
    doneMoving: 'Done',
    mapFit: 'Fit area',
    mapPNG: 'Save map',
    showInspector: 'Cell details',
    coverageFraction: 'Cell within study area',
    layersTitle: 'Layers & filters',
    legendNote: 'Darker cells have more mapped road length per km².',
    densityLegend: 'Road density · km/km²',
    roadScaleNote: 'Zoom in to see local and service roads.',
    overviewGridNote: 'Grid lines follow the selected spacing and are clipped at the study boundary.',
    sourceRoads: 'Mapped roads in this cell',
    sourceRoadsHelp: 'Open a source way to check its OpenStreetMap tags.',
    pickGridLoading: 'Loading grid…',
    loadGridError: 'The grid could not be loaded. Try again.',
    roadInventoryError: 'The road list could not be loaded. Reopen to retry.',
    retry: 'Try again',
    checkEngine: 'Checking for the local GIS engine…',
    connectedEngine: 'Local GIS engine connected',
    missingEngine: 'The local GIS packages are missing',
    missingEngineHelp: 'Close this server and start the project with the launcher. It installs the required packages on the first run.',
    tryCell: 'Use preset cell',
    chooseSelection: 'Choose how to select an area',
    reportSettings: 'Analysis settings',
    keyboardMap: 'Arrow keys pan. Plus and minus zoom. Enter selects the cell at the centre.',
    panHint: 'Drag to pan. On a phone, tap Move map first.',
    loadingDetail: 'Loading the study map…',
    workingLabel: 'Calculating your selection…',
    detailReportCredit: 'Research credits',
    mapDataLabel: 'Map data',
    studyMetadata: 'Study information',
    researchDesk: 'Methods & evidence',
    zoomInLabel: 'Zoom in',
    zoomOutLabel: 'Zoom out'
  },
  ckb: {
    releaseMethods: 'نەخشە و هێڵکاریی توێژینەوە', archiveNotice: 'نەخشەی ئێستا وەشانێکی جیاواز بەکاردەهێنێت.', archiveOpen: 'بینینی ئەنجامە ئەرشیفکراوەکان', ringCompareLink: 'بەراوردی بازنەکان',
    ringComparisonTitle: 'بەراوردی بازنەشەقامەکان', ringComparisonSub: 'چڕیی ناوچەکان بەراورد بکە؛ پۆلە هەڵبژێردراوەکان لە چین و فلتەرەکان بەکاردێن.',
    ringInside: 'ناو بازنەکان', ringBetween: 'نێوان بازنەکان', ringAreaHead: 'ڕووبەر (کم²)', ringRoadHead: 'ڕێگا (کم)', ringDensityHead: 'چڕی (کم/کم²)',
    insideRingHelp: 'هەر بازنەیەک بازنەکانی ناو خۆی دەگرێتەوە؛ ئەم کۆیانە کۆ مەکەرەوە.', betweenRingHelp: 'هەر پشتێنەیەک تەنها زەوی و ڕێگای نێوان سنوورەکان دەگرێتەوە. ڕیزی یەکەم ناو ٦٠ مەترییە.',
    ringFirst: 'ناو ٦٠ مەتر', ring100Belt: '٦٠–١٠٠ مەتر', ring120Belt: '١٠٠–١٢٠ مەتر', ring150Belt: '١٢٠–١٥٠ مەتر (مۆدێلکراو)',
    ringAll: 'ناو {ring}', ringMap: 'پیشاندانی سنوور لە نەخشە', ringMapLabel: 'سنووری دیاریکراو: {ring}', ringClear: 'لابردنی سنوور',
    ringMapNote: 'تەنها سنوور پیشان دەدرێت. کۆی نەخشە و خانەکان هەر بۆ ناوچەی هەڵبژێردراوە.',
    ringModelNote: 'بەشی داخستنی سنووری ١٥٠ مەتری مۆدێلکراوە. هێڵی پچڕپچڕ وەک ڕێگا ناژمێردرێت.',
    ringCsv: 'داگرتنی CSVی بەراورد', ringResearchResults: 'ئەنجامەکانی توێژینەوە', ringMapError: 'سنوور بار نەکرا. ژمارەکانی بەراورد بەردەستن.',
    zone_erbil: 'ناوچەی بازنەشەقامی ١٢٠',
    zone_central: 'قەڵا · ٢.٥ کم',
    zone_ring60: '٦٠ م · شەقامی کوردستان',
    zone_ring100: '١٠٠ م · پێشەوا قازی',
    zone_ring150: '١٥٠ م · سنووری مۆدێلکراو',
    focus_ring60: '٦٠ م',
    focus_ring100: '١٠٠ م',
    focus_erbil: '١٢٠ م',
    focus_ring150: '١٥٠ م (مۆدێلکراو)',
    useFocusZone: 'بەکارهێنانی هەموو ناوچە',
    modeledClosureLegend: 'هێڵی پچڕپچڕ: بەشی مۆدێلکراوی سنوور',
    modeledBoundaryNote: 'هێڵی پچڕپچڕ تەنها ناوچەی توێژینەوە دادەخات. ڕێگا نییە و لە درێژیی ڕێگا ناژمێردرێت.',
    modeledResultsNote: 'ئەم ئەنجامە سنووری مۆدێلکراوی ١٥٠ مەتری بەکار دەهێنێت. هێڵی مۆدێلکراو لە درێژیی ڕێگا ناژمێردرێت.',
    mappedBoundary: 'بازنەشەقامی نەخشەکراو',
    modeledBoundary: 'کەوانەی نەخشەکراو + بەشی مۆدێلکراو',
    modeledArcFile: 'بەشی مۆدێلکراوی ١٥٠ مەتری (GeoJSON)',
    modeledArcFileSub: 'هێڵێکی گریمانەیی تەنها بۆ دیاریکردنی سنوور؛ ڕێگا نییە.',
    ringsTab: 'سنووری بازنەشەقامەکان',
    ringsTitle: 'بەراوردی ناو بازنەشەقامەکان',
    ringsHelp: 'ناوچەکان لە یەکدا جێ دەگرن. کۆیان مەکەوە. ناوی ڕێگاکان ئاماژەیە بە پانیی ناونراو، نەک نیوەتیرە.',
    ringsScenario: 'تەنها بازنەشەقامی ١٥٠ مەتری بەشێکی گریمانەیی هەیە. گۆڕینی سنوور دەکرێت ڕووبەر و چڕی بگۆڕێت، بەڵام ڕێگای نەخشەکراو زیاد ناکات.',
    boundaryMethod: 'شێوازی دیاریکردنی سنوور',
    layerHint: 'بۆ گۆڕینی ناوی شەقام و هێڵی خانەبەندی و پۆلی ڕێگا، چینەکان و پاڵاوتن بکەرەوە.',
    displayLayers: 'چینەکانی نەخشە',
    advancedFilters: 'پۆلی ڕێگا و ڕێکخستنی پیشاندان',
    streetNameHelp: 'بە بنەڕەت چالاکە. نەخشەکە گەورە بکە بۆ بینینی ناوی شەقامی زیاتر.',
    checkingEngine: 'پشکنینی بزوێنەری ناوخۆیی…',
    localEngineLabel: 'داگرتنی سەرچاوەکراوە',
    localEngineTitle: 'شیکردنەوەی ورد لەسەر کۆمپیوتەرەکەت جێبەجێ بکە',
    localEngineSummary: 'ناو فایلەکە بزوێنەری پایتۆن و داتای ڕێگاکانی هەولێر هەیە. دەتوانیت سنوورێک بکێشیت، چڕیی ڕێگا بپێویت و نەخشە و ئەنجامەکان هەناردە بکەیت. هەژمار یان کلیلی API پێویست نییە.',
    engineDownload: 'داگرتنی ZIPی پڕۆژە',
    engineRepository: 'بینینی سەرچاوە لە GitHub',
    manualEngineTitle: 'دامەزراندنی دەستی',
    engineInstall: 'دامەزرێنە:',
    enginePythonVersion: 'Python 3.11 یان نوێتر',
    engineExtract: '، پاشان فایلە ZIPەکە دەربهێنە.',
    engineRunWindows: 'لە ویندۆز دوو کرتە بکە لە',
    engineRunUnix: 'لە macOS یان Linux تێرمیناڵ لە فۆڵدەری دەرهێنراو بکەرەوە و ئەمە بنووسە:',
    engineOpenLocal: 'تێرمیناڵەکە مەداخە. بۆ دەستپێکردنی شیکردنەوەی ورد، ئەو ناونیشانە ناوخۆییە بکەرەوە کە پیشانت دەدات.',
    engineFirstRun: 'لە یەکەم جێبەجێکردندا ئینتەرنێت بۆ دامەزراندنی پاکێجەکانی GIS پێویستە. پاشان شیکردنەوە بە داتای ناو پڕۆژەکە بێ ئینتەرنێت کار دەکات.',
    engineManualGuide: 'خوێندنەوەی ڕێنمایی دامەزراندن و شیکردنەوە',
    agentEngineTitle: 'دامەزراندن بە یاریدەدەری زیرەکی دەستکرد',
    engineAgentInstructions: 'فۆڵدەری دەرهێنراو لە یاریدەدەری کۆدنووسینەکەت بکەرەوە و داوای لێ بکە ڕێنماییەکە بخوێنێتەوە. لە چاتی ئاساییدا پرۆمپتەکە کۆپی بکە و فەرمانەکان لە کۆمپیوتەرەکەت جێبەجێ بکە.',
    engineAgentGuide: 'کردنەوەی ڕێنمایی یاریدەدەری زیرەکی دەستکرد',
    getLocalEngine: 'داگرتنی بزوێنەری سەرچاوەکراوەی GIS',
    sortInventory: 'ڕیزکردنی ڕێگاکان',
    viewResults: 'بینینی ئەنجامەکان',
    lengthDescending: 'درێژترین سەرەتا',
    lengthAscending: 'کورتترین سەرەتا',
    nameAscending: 'ناو بە ڕیزی پیتەکان',
    nameDescending: 'ناو بە ڕیزی پێچەوانە',
    researchLabel: 'ئەطلەسی توێژینەوە · هەولێر، عێراق',
    headline: 'چڕیی ڕێگا لە هەولێر',
    intro: 'توێژینەوەیەکی GIS لەبارەی دابەشبوونی ڕێگا نەخشەکراوەکانی هەولێر. ناوچە، قەبارەی خانە و پۆلی ڕێگاکان بەراورد بکە.',
    brand: 'ئەطلەسی ڕێگاکانی هەولێر',
    brandSub: 'توێژینەوەی چڕیی ڕێگا',
    researchBy: 'توێژینەوەی',
    supervisedBy: 'بە سەرپەرشتیی',
    college: 'کۆلێژی ئەندازیاری',
    university: 'زانکۆی سەلاحەدین–هەولێر',
    welcome: 'دەربارەی توێژینەوە',
    welcomeTitle: 'توێژینەوەیەک لەبارەی چڕیی ڕێگا لە هەولێر',
    welcomeDesc: 'ئەم ئەطلەسە درێژیی ڕێگا نەخشەکراوەکانی ئۆتۆمبێل بۆ هەر کیلۆمەترێکی چوارگۆشە دەپێوێت. نەخشەکان و خانەکانی ٢٥٠ مەتر تا ١ کیلۆمەتر ببینە و ڕێگای هەژمارکردن بپشکنە.',
    welcomeEnter: 'کردنەوەی ئەطلەس',
    welcomeFigures: 'بینینی نەخشە و هێڵکارییەکانی توێژینەوە',
    welcomeEnterDetail: 'کردنەوەی شیکردنەوەی ورد',
    plateTitle: 'ناوچەی توێژینەوە · ناو بازنەشەقامی ١٢٠ مەتری',
    collegeEmblem: 'نیشانی کۆلێژی ئەندازیاری، زانکۆی سەلاحەدین–هەولێر',
    mapSection: 'نەخشەی توێژینەوە',
    dashboard: 'پوختە',
    detailTitle: 'شیکردنەوەی وردی ڕێگاکان',
    detailIntro: 'خانەیەک هەڵبژێرە یان ناوچەیەک بکێشە. ڕێگاکانی ناوی بپێوە و داتا سەرەکییەکان بپشکنە.',
    detailEyebrow: 'ئەطلەسی توێژینەوە · شیکردنەوەی ناوچە',
    mapInstruction: 'خانەیەک هەڵبژێرە. بۆ جووڵاندن ڕایبکێشە؛ بۆ گەورەکردن سەرەتا کلیک لە نەخشە بکە.',
    mapInstructionTouch: 'بۆ پشکنین دەست لە خانەیەک بدە.',
    mapMoving: 'ڕایبکێشە بۆ جووڵاندن، بە دوو پەنجە گەورە و بچووک بکە. بۆ گەڕانەوە تەواو دابگرە.',
    moveMap: 'جووڵاندنی نەخشە',
    doneMoving: 'تەواو',
    mapFit: 'گونجاندنی ناوچە',
    mapPNG: 'پاشەکەوتی نەخشە',
    showInspector: 'وردەکاریی خانە',
    coverageFraction: 'بەشی خانە لە ناوچەی توێژینەوە',
    layersTitle: 'چینەکان و پاڵاوتن',
    legendNote: 'خانەی تۆختر درێژیی ڕێگای نەخشەکراوی زیاتر لە هەر km² ـێکدا هەیە.',
    densityLegend: 'چڕیی ڕێگا · km/km²',
    roadScaleNote: 'گەورەی بکە بۆ بینینی ڕێگاکانی گەڕەک و خزمەتگوزاری.',
    overviewGridNote: 'هێڵەکانی خانەبەندی بەپێی قەبارەی هەڵبژێردراون و لە سنووری توێژینەوەدا دەبڕدرێن.',
    sourceRoads: 'ڕێگا نەخشەکراوەکانی خانەکە',
    sourceRoadsHelp: 'ڕێگایەک بکەرەوە بۆ پشکنینی تاگەکانی لە OpenStreetMap.',
    pickGridLoading: 'خانەبەندی بار دەکرێت…',
    loadGridError: 'خانەبەندی بار نەکرا. دووبارە هەوڵ بدەرەوە.',
    roadInventoryError: 'لیستی ڕێگاکان بار نەکرا. دایبخە و دووبارە بیکەرەوە.',
    retry: 'دووبارە هەوڵ بدە',
    checkEngine: 'پشکنینی بزوێنەری GIS ـی ناوخۆیی…',
    connectedEngine: 'بزوێنەری ناوخۆیی GIS پەیوەستە',
    missingEngine: 'پاکەتەکانی GIS لە خزمەتگوزاریی ناوخۆیی نییە',
    missingEngineHelp: 'خزمەتگوزارییەکە دابخە و پڕۆژەکە بە لانچەر بەڕێ بخە. یەکەم جار پاکەتە پێویستەکان دادەمەزرێن.',
    tryCell: 'بەکارهێنانی خانە',
    chooseSelection: 'شێوازی هەڵبژاردنی ناوچە',
    reportSettings: 'ڕێکخستنەکانی شیکردنەوە',
    keyboardMap: 'تیرەکان نەخشەکە دەجووڵێنن. + و − قەبارە دەگۆڕن. Enter خانەی ناوەند هەڵدەبژێرێت.',
    panHint: 'ڕایبکێشە بۆ جووڵاندن. لە مۆبایل سەرەتا جووڵاندنی نەخشە دابگرە.',
    loadingDetail: 'نەخشەی توێژینەوە بار دەکرێت…',
    workingLabel: 'هەڵبژاردەکەت هەژمار دەکرێت…',
    detailReportCredit: 'زانیاریی توێژینەوە',
    mapDataLabel: 'داتای نەخشە',
    studyMetadata: 'زانیاریی توێژینەوە',
    researchDesk: 'ڕێباز و بەڵگە',
    zoomInLabel: 'گەورەکردن',
    zoomOutLabel: 'بچووککردنەوە'
  }
};

export function readLanguage() {
  try { return localStorage.getItem('erbil-atlas-language') === 'ckb' ? 'ckb' : 'en'; }
  catch { return 'en'; }
}

export function rememberLanguage(lang) {
  try { localStorage.setItem('erbil-atlas-language', lang); }
  catch { /* The interface still works with storage disabled. */ }
}

export function translateUI(lang, getText) {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ckb' ? 'rtl' : 'ltr';
  document.querySelectorAll('[data-t]').forEach(el => { el.textContent = getText(el.dataset.t); });
  document.querySelectorAll('[data-aria]').forEach(el => el.setAttribute('aria-label', getText(el.dataset.aria)));
  document.querySelectorAll('[data-language]').forEach(el => {
    el.setAttribute('aria-pressed', String(el.dataset.language === lang));
  });
}

function isInternalNavigation() {
  if (performance.getEntriesByType('navigation')[0]?.type === 'reload') return false;
  if (!document.referrer) return false;
  const previous = new URL(document.referrer);
  if (previous.origin !== location.origin) return false;
  const directory = new URL('.', import.meta.url).pathname;
  if (!previous.pathname.startsWith(directory)) return false;
  const path = previous.pathname.slice(directory.length);
  return ['', 'index', 'index.html', 'detailed', 'detailed.html', 'study'].includes(path) || path.startsWith('study/');
}

export function installWelcome({ onLanguage, detailed = false, studyURL = new URL('./study/', import.meta.url).href }) {
  const modal = document.createElement('dialog');
  modal.className = 'atlas-welcome';
  modal.id = 'welcomeScreen';
  modal.setAttribute('aria-labelledby', 'welcomeTitle');
  modal.innerHTML = `
    <div class="welcome-layout">
      <div class="welcome-copy">
        <div class="welcome-masthead">
          <a data-aria="collegeEmblem" href="https://engineering.su.edu.krd/" aria-label="College of Engineering" target="_blank" rel="noreferrer">
            <img width="68" height="68" src="assets/sue-engineering-emblem.jpg" alt="">
          </a>
          <div><strong data-t="college">College of Engineering</strong><span data-t="university">Salahaddin University–Erbil</span></div>
          <div class="language welcome-language" aria-label="Language">
            <button type="button" data-language="en" lang="en">EN</button>
            <button type="button" data-language="ckb" lang="ckb">کوردی</button>
          </div>
        </div>
        <p class="study-kicker" data-t="researchLabel">Research atlas · Erbil, Iraq</p>
        <h2 id="welcomeTitle" data-t="welcomeTitle">Research on road density in Erbil</h2>
        <p class="welcome-description" data-t="welcomeDesc"></p>
        <dl class="welcome-credits">
          <div><dt data-t="researchBy">Research by</dt><dd><bdi>Lezan Fakhir</bdi></dd></div>
          <div><dt data-t="supervisedBy">Supervised by</dt><dd><bdi>Ali Abdulwahid</bdi></dd></div>
        </dl>
        <form method="dialog" class="welcome-actions">
          <button class="primary welcome-enter" value="enter" autofocus data-t="${detailed ? 'welcomeEnterDetail' : 'welcomeEnter'}"></button>
          <a class="welcome-figures" href="${studyURL}" data-t="welcomeFigures">See the research figures and charts</a>
        </form>
      </div>
      <figure class="welcome-plate">
        <img src="assets/erbil-study-plate.svg" width="510" height="505" alt="">
        <figcaption><strong data-t="plateTitle"></strong><span>© OpenStreetMap contributors · ODbL</span></figcaption>
      </figure>
    </div>`;
  document.body.append(modal);
  document.querySelectorAll('[data-language]').forEach(button => {
    button.addEventListener('click', () => onLanguage(button.dataset.language));
  });
  const open = () => {
    if (!modal.open) modal.showModal();
  };
  document.querySelectorAll('[data-welcome-open]').forEach(button => button.addEventListener('click', open));
  if (!isInternalNavigation()) open();
  return modal;
}
