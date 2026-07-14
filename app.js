// ReturnFlow Application Logic

// --- Global Application State ---
let returnRecords = [];
let processedOrderIds = new Set();
let mappingRules = {
    change: ["단순변심", "취소", "고객단순변심", "단순반품", "디자인불만족"],
    defect: ["상품불량", "상품이 불량이거나 훼손", "제품하자", "외관불량"],
    size: ["사이즈가 맞지않음", "사이즈", "사이즈/중량/용량"],
    material: ["재질/소재", "소재", "재질/소재/기능", "원단/자재/작동"],
    color: ["색상", "디자인/ 색상"],
    wrong: ["다른 상품이 배송"],
    etc: ["기타", "분리 배송 후 합반품", "배송지연", "웹 상품정보와 다름"]
};
let lastUpdateDate = "";
let memoText = "";
let chartInstance = null;
let currentChartType = "doughnut";
let selectedStyleNumber = null;
let activeSort = { column: "total", direction: "desc" };

// --- UI Elements ---
const dropZone = document.getElementById("dropZone");
const excelFilesInput = document.getElementById("excelFilesInput");
const uploadedFilesList = document.getElementById("uploadedFilesList");
const lastUpdateDateInput = document.getElementById("lastUpdateDate");
const memoTextInput = document.getElementById("memoText");
const saveMemoBtn = document.getElementById("saveMemoBtn");
const aggregateTableBody = document.getElementById("aggregateTableBody");
const totalOrdersCountEl = document.getElementById("totalOrdersCount");
const styleSearchInput = document.getElementById("styleSearchInput");
const clearDataBtn = document.getElementById("clearDataBtn");
const loadMockBtn = document.getElementById("loadMockBtn");
const detailPanel = document.getElementById("detailPanel");
const detailStyleNumberEl = document.getElementById("detailStyleNumber");
const detailTableBody = document.getElementById("detailTableBody");
const closeDetailPanelBtn = document.getElementById("closeDetailPanelBtn");

// Filter inputs
const startDateInput = document.getElementById("startDate");
const endDateInput = document.getElementById("endDate");
const downloadCumulativeExcelBtn = document.getElementById("downloadCumulativeExcelBtn");
const downloadPeriodExcelBtn = document.getElementById("downloadPeriodExcelBtn");

// Tabs
const navItems = document.querySelectorAll(".nav-item");
const tabContents = document.querySelectorAll(".tab-content");

// Mapping Rule Settings
const mappingRuleGrid = document.getElementById("mappingRuleGrid");
const saveMappingBtn = document.getElementById("saveMappingBtn");
const resetMappingBtn = document.getElementById("resetMappingBtn");

// Backup & Restore
const backupDataBtn = document.getElementById("backupDataBtn");
const restoreFileInput = document.getElementById("restoreFileInput");
const restoreFileInfo = document.getElementById("restoreFileInfo");
const btnFileTrigger = document.querySelector(".btn-file-trigger");
const themeToggleBtn = document.getElementById("themeToggleBtn");
const storageBar = document.getElementById("storageBar");
const storageText = document.getElementById("storageText");

// Toast elements
const toastEl = document.getElementById("toast");

// Helper translation mapping
const categoryMeta = {
    change: { name: "단순변심", color: "#06b6d4" },
    defect: { name: "상품불량", color: "#ef4444" },
    size: { name: "사이즈불만족", color: "#f59e0b" },
    material: { name: "재질/소재", color: "#10b981" },
    color: { name: "색상", color: "#8b5cf6" },
    wrong: { name: "오배송", color: "#ec4899" },
    etc: { name: "기타", color: "#64748b" }
};

// --- Initialization ---
document.addEventListener("DOMContentLoaded", () => {
    // 1. Load Data from localStorage
    loadStateFromStorage();

    // 2. Initialize Lucide Icons
    if (window.lucide) {
        window.lucide.createIcons();
    }

    // 3. Render initial views
    initTabs();
    initTheme();
    renderStats();
    renderAggregateTable();
    initChart();
    renderMappingConfig();
    updateStorageUsage();

    // 4. Register Event Listeners
    initEventListeners();
});

// --- Toast Alert Helper ---
function showToast(message, type = "info") {
    toastEl.className = `toast show toast-${type}`;
    toastEl.innerHTML = ``;
    
    let icon = "info";
    if (type === "success") icon = "check-circle-2";
    if (type === "danger") icon = "alert-circle";
    
    toastEl.innerHTML = `<i data-lucide="${icon}"></i> <span>${message}</span>`;
    if (window.lucide) window.lucide.createIcons();
    
    setTimeout(() => {
        toastEl.classList.remove("show");
    }, 3000);
}

// --- Local Storage Management ---
function saveStateToStorage() {
    try {
        const state = {
            returnRecords,
            processedOrderIds: Array.from(processedOrderIds),
            mappingRules,
            lastUpdateDate,
            memoText
        };
        localStorage.setItem("return_tracker_db", JSON.stringify(state));
        updateStorageUsage();
    } catch (e) {
        console.error("Local Storage Save Error: ", e);
        showToast("데이터 저장에 실패했습니다. 용량이 가득 찼을 수 있습니다.", "danger");
    }
}

function loadStateFromStorage() {
    const rawData = localStorage.getItem("return_tracker_db");
    if (rawData) {
        try {
            const state = JSON.parse(rawData);
            returnRecords = state.returnRecords || [];
            processedOrderIds = new Set(state.processedOrderIds || []);
            
            // Set dynamic mapping rules or load default if missing
            if (state.mappingRules) {
                mappingRules = state.mappingRules;
            }
            
            lastUpdateDate = state.lastUpdateDate || "";
            memoText = state.memoText || "";
            
            // Set UI inputs
            lastUpdateDateInput.value = lastUpdateDate;
            memoTextInput.value = memoText;
            totalOrdersCountEl.textContent = processedOrderIds.size;
        } catch (e) {
            console.error("Local Storage Parse Error: ", e);
            showToast("저장된 데이터를 불러오는 중 오류가 발생했습니다.", "danger");
        }
    } else {
        // Set default date to today
        const today = new Date().toISOString().split("T")[0];
        lastUpdateDate = today;
        lastUpdateDateInput.value = today;
    }
}

// Update LocalStorage storage progress bar
function updateStorageUsage() {
    try {
        const total = 5 * 1024 * 1024; // 5MB standard localStorage size
        const used = encodeURIComponent(JSON.stringify(localStorage)).length;
        const percentage = Math.min((used / total) * 100, 100).toFixed(1);
        
        storageBar.style.width = `${percentage}%`;
        storageText.textContent = `로컬 저장소 사용량: ${percentage}% (${(used / 1024).toFixed(1)} KB / 5,120 KB)`;
        
        if (percentage > 85) {
            storageBar.style.backgroundColor = "var(--danger)";
        } else if (percentage > 50) {
            storageBar.style.backgroundColor = "var(--warning)";
        } else {
            storageBar.style.backgroundColor = "var(--accent)";
        }
    } catch (e) {
        storageText.textContent = "저장 용량을 계산할 수 없습니다.";
    }
}

// --- Theme Switcher ---
function initTheme() {
    const savedTheme = localStorage.getItem("return_tracker_theme") || "dark";
    if (savedTheme === "light") {
        document.body.classList.add("light-theme");
    }
    
    themeToggleBtn.addEventListener("click", () => {
        document.body.classList.toggle("light-theme");
        const currentTheme = document.body.classList.contains("light-theme") ? "light" : "dark";
        localStorage.setItem("return_tracker_theme", currentTheme);
        if (chartInstance) {
            chartInstance.destroy();
            initChart();
        }
    });
}

// --- Tab Router ---
function initTabs() {
    navItems.forEach(item => {
        item.addEventListener("click", () => {
            const tabName = item.getAttribute("data-tab");
            
            navItems.forEach(nav => nav.classList.remove("active"));
            tabContents.forEach(content => content.classList.remove("active"));
            
            item.classList.add("active");
            document.getElementById(`${tabName}-tab`).classList.add("active");
        });
    });
}

// --- Event Listeners Registration ---
function initEventListeners() {
    // Save Memo & Date
    saveMemoBtn.addEventListener("click", () => {
        lastUpdateDate = lastUpdateDateInput.value;
        memoText = memoTextInput.value;
        saveStateToStorage();
        showToast("최종 업데이트 일자 및 메모가 로컬에 저장되었습니다.", "success");
    });

    // File Upload Handlers
    dropZone.addEventListener("dragover", (e) => {
        e.preventDefault();
        dropZone.classList.add("dragover");
    });

    dropZone.addEventListener("dragleave", () => {
        dropZone.classList.remove("dragover");
    });

    dropZone.addEventListener("drop", (e) => {
        e.preventDefault();
        dropZone.classList.remove("dragover");
        const files = e.dataTransfer.files;
        if (files.length > 0) {
            handleUploadedFiles(files);
        }
    });

    excelFilesInput.addEventListener("change", (e) => {
        const files = e.target.files;
        if (files.length > 0) {
            handleUploadedFiles(files);
        }
    });

    // Search Box Filter
    styleSearchInput.addEventListener("input", () => {
        renderAggregateTable();
        updateChartData();
    });

    // Sort Click Event
    document.querySelectorAll(".clickable-header").forEach(th => {
        th.addEventListener("click", () => {
            const column = th.getAttribute("data-sort");
            if (activeSort.column === column) {
                activeSort.direction = activeSort.direction === "asc" ? "desc" : "asc";
            } else {
                activeSort.column = column;
                activeSort.direction = "desc";
            }
            renderAggregateTable();
        });
    });

    // Clear All Data
    clearDataBtn.addEventListener("click", () => {
        if (confirm("정말로 모든 반품 데이터와 중복 주문 목록을 초기화하시겠습니까?\n이 작업은 되돌릴 수 없습니다.")) {
            returnRecords = [];
            processedOrderIds.clear();
            selectedStyleNumber = null;
            saveStateToStorage();
            
            // UI Reset
            totalOrdersCountEl.textContent = "0";
            detailPanel.style.display = "none";
            renderStats();
            renderAggregateTable();
            updateChartData();
            showToast("모든 데이터가 성공적으로 초기화되었습니다.", "success");
        }
    });

    // Close Detail Panel
    closeDetailPanelBtn.addEventListener("click", () => {
        detailPanel.style.display = "none";
        selectedStyleNumber = null;
        
        // Remove table highlights
        const rows = aggregateTableBody.querySelectorAll("tr");
        rows.forEach(r => r.classList.remove("selected-row"));
        
        updateChartData(null); // Reset chart to show overall counts
    });

    // Chart Type Change Buttons
    document.getElementById("btnChartDoughnut").addEventListener("click", () => {
        currentChartType = "doughnut";
        document.getElementById("btnChartDoughnut").classList.add("active");
        document.getElementById("btnChartBar").classList.remove("active");
        if (chartInstance) {
            chartInstance.destroy();
            initChart();
        }
    });

    document.getElementById("btnChartBar").addEventListener("click", () => {
        currentChartType = "bar";
        document.getElementById("btnChartBar").classList.add("active");
        document.getElementById("btnChartDoughnut").classList.remove("active");
        if (chartInstance) {
            chartInstance.destroy();
            initChart();
        }
    });

    // Save Mapping Configurations
    saveMappingBtn.addEventListener("click", () => {
        const categories = ["change", "defect", "size", "material", "color", "wrong", "etc"];
        categories.forEach(cat => {
            const input = document.getElementById(`mapping-${cat}`);
            if (input) {
                mappingRules[cat] = input.value.split(",")
                    .map(item => item.trim())
                    .filter(item => item.length > 0);
            }
        });

        // Recalculate existing categories based on rawReturnReason
        reclassifyRecords();
        saveStateToStorage();
        
        // UI Updates
        renderStats();
        renderAggregateTable();
        updateChartData();
        if (selectedStyleNumber) {
            showDetailPanel(selectedStyleNumber);
        }
        
        showToast("분류 매핑 규칙이 저장되고 집계가 갱신되었습니다.", "success");
    });

    // Reset Mapping Configuration
    resetMappingBtn.addEventListener("click", () => {
        if (confirm("반품 사유 규칙을 기본값으로 원복하시겠습니까?")) {
            mappingRules = {
                change: ["단순변심", "취소", "고객단순변심", "단순반품", "디자인불만족"],
                defect: ["상품불량", "상품이 불량이거나 훼손", "제품하자", "외관불량"],
                size: ["사이즈가 맞지않음", "사이즈", "사이즈/중량/용량"],
                material: ["재질/소재", "소재", "재질/소재/기능", "원단/자재/작동"],
                color: ["색상", "디자인/ 색상"],
                wrong: ["다른 상품이 배송"],
                etc: ["기타", "분리 배송 후 합반품", "배송지연", "웹 상품정보와 다름"]
            };
            renderMappingConfig();
            reclassifyRecords();
            saveStateToStorage();
            
            renderStats();
            renderAggregateTable();
            updateChartData();
            showToast("기본 규칙으로 초기화되었습니다.", "success");
        }
    });

    // Excel Downloads
    downloadCumulativeExcelBtn.addEventListener("click", () => exportExcelData(false));
    downloadPeriodExcelBtn.addEventListener("click", () => exportExcelData(true));

    // Backup Data
    backupDataBtn.addEventListener("click", () => {
        const dataStr = JSON.stringify({
            returnRecords,
            processedOrderIds: Array.from(processedOrderIds),
            mappingRules,
            lastUpdateDate,
            memoText
        }, null, 2);
        
        const blob = new Blob([dataStr], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        const formattedDate = new Date().toISOString().slice(0,10);
        a.download = `ReturnFlow_Backup_${formattedDate}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showToast("백업 JSON 파일이 생성되었습니다.", "success");
    });

    // Restore File trigger
    btnFileTrigger.addEventListener("click", () => restoreFileInput.click());
    restoreFileInput.addEventListener("change", (e) => {
        const file = e.target.files[0];
        if (!file) return;
        
        restoreFileInfo.textContent = `파일 로드 중: ${file.name}`;
        
        const reader = new FileReader();
        reader.onload = function(event) {
            try {
                const importedState = JSON.parse(event.target.result);
                
                // Simple validation
                if (!importedState.returnRecords) {
                    throw new Error("올바른 백업 형식이 아닙니다.");
                }
                
                returnRecords = importedState.returnRecords;
                processedOrderIds = new Set(importedState.processedOrderIds || []);
                mappingRules = importedState.mappingRules || mappingRules;
                lastUpdateDate = importedState.lastUpdateDate || "";
                memoText = importedState.memoText || "";
                
                // Save to localStorage
                saveStateToStorage();
                
                // UI update
                lastUpdateDateInput.value = lastUpdateDate;
                memoTextInput.value = memoText;
                totalOrdersCountEl.textContent = processedOrderIds.size;
                
                renderStats();
                renderAggregateTable();
                updateChartData();
                renderMappingConfig();
                
                restoreFileInfo.textContent = `성공적으로 복구되었습니다: ${returnRecords.length}개 반품 건`;
                showToast("데이터 복원이 완료되었습니다.", "success");
            } catch (err) {
                console.error(err);
                restoreFileInfo.textContent = "오류: 올바르지 않은 백업 파일입니다.";
                showToast("데이터 복원에 실패했습니다. 파일 무결성을 확인하세요.", "danger");
            }
        };
        reader.readAsText(file);
    });

    // Load Mock Data Button
    loadMockBtn.addEventListener("click", () => {
        loadMockData();
    });
}

// Generate sample return records for demo/testing
function loadMockData() {
    const mockRecords = [
        { orderId: "ORD-2026-0001", originalProductCode: "33874_KNIT-M-02_0003", rawReturnReason: "단순변심", detailReturnReason: "마음에 들지 않음", date: "2026-07-01", fileName: "mock_returns_july.xlsx" },
        { orderId: "ORD-2026-0002", originalProductCode: "33874_KNIT-M-02_0003", rawReturnReason: "상품불량", detailReturnReason: "실밥 터짐 및 단추 탈락", date: "2026-07-02", fileName: "mock_returns_july.xlsx" },
        { orderId: "ORD-2026-0003", originalProductCode: "33874_JEAN-L-01_0001", rawReturnReason: "사이즈가 맞지않음", detailReturnReason: "사이즈 생각보다 작음", date: "2026-07-03", fileName: "mock_returns_july.xlsx" },
        { orderId: "ORD-2026-0004", originalProductCode: "33874_JEAN-L-01_0001", rawReturnReason: "재질/소재", detailReturnReason: "원단 재질이 부드럽지 않고 거침", date: "2026-07-04", fileName: "mock_returns_july.xlsx" },
        { orderId: "ORD-2026-0005", originalProductCode: "33874_SHOES-260_0012", rawReturnReason: "색상", detailReturnReason: "화면보다 색상이 너무 어두움", date: "2026-07-05", fileName: "mock_returns_july.xlsx" },
        { orderId: "ORD-2026-0006", originalProductCode: "33874_SHOES-260_0012", rawReturnReason: "다른 상품이 배송", detailReturnReason: "260 사이즈가 아닌 270 사이즈로 옴", date: "2026-07-06", fileName: "mock_returns_july.xlsx" },
        { orderId: "ORD-2026-0007", originalProductCode: "33874_HAT-F_0002", rawReturnReason: "배송지연", detailReturnReason: "배송이 일주일 넘게 걸려 취소함", date: "2026-07-07", fileName: "mock_returns_july.xlsx" },
        // Duplicates test
        { orderId: "ORD-2026-0008", originalProductCode: "33874_KNIT-M-02_0003", rawReturnReason: "단순변심", detailReturnReason: "단순 반품", date: "2026-07-08", fileName: "mock_returns_august.xlsx" },
        { orderId: "ORD-2026-0009", originalProductCode: "33874_JEAN-L-01_0001", rawReturnReason: "제품하자", detailReturnReason: "박음질 불량으로 지퍼 고장", date: "2026-07-09", fileName: "mock_returns_august.xlsx" },
        { orderId: "ORD-2026-0010", originalProductCode: "33874_JEAN-L-01_0001", rawReturnReason: "사이즈", detailReturnReason: "", date: "2026-07-10", fileName: "mock_returns_august.xlsx" },
        { orderId: "ORD-2026-0011", originalProductCode: "33874_JEAN-L-01_0001", rawReturnReason: "단순반품", detailReturnReason: "", date: "2026-07-11", fileName: "mock_returns_august.xlsx" },
        { orderId: "ORD-2026-0012", originalProductCode: "33874_T-SHIRT_0005", rawReturnReason: "디자인불만족", detailReturnReason: "생각한 핏이 아님", date: "2026-07-12", fileName: "mock_returns_august.xlsx" },
        { orderId: "ORD-2026-0013", originalProductCode: "33874_T-SHIRT_0005", rawReturnReason: "외관불량", detailReturnReason: "목 뒷부분 이염 발견", date: "2026-07-12", fileName: "mock_returns_august.xlsx" }
    ];

    let added = 0;
    let duplicate = 0;

    mockRecords.forEach(rec => {
        if (processedOrderIds.has(rec.orderId)) {
            duplicate++;
            return;
        }

        const productCode = cleanProductCode(rec.originalProductCode);
        const category = classifyReason(rec.rawReturnReason);

        returnRecords.push({
            id: Date.now() + Math.random().toString(36).substr(2, 9),
            orderId: rec.orderId,
            originalProductCode: rec.originalProductCode,
            productCode: productCode,
            rawReturnReason: rec.rawReturnReason,
            detailReturnReason: rec.detailReturnReason,
            date: rec.date,
            category: category,
            fileName: rec.fileName
        });

        processedOrderIds.add(rec.orderId);
        added++;
    });

    saveStateToStorage();
    renderStats();
    renderAggregateTable();
    updateChartData();
    totalOrdersCountEl.textContent = processedOrderIds.size;

    showToast(`샘플 데이터 로드 완료! 추가됨: ${added}건, 중복 생략: ${duplicate}건`, "success");
}

// --- Excel File Upload & Processing Core ---
function handleUploadedFiles(files) {
    let filesProcessed = 0;
    let totalFiles = files.length;
    let addedCount = 0;
    let duplicateCount = 0;

    uploadedFilesList.innerHTML = "";

    Array.from(files).forEach(file => {
        const fileBadge = document.createElement("div");
        fileBadge.className = "file-badge";
        fileBadge.innerHTML = `
            <i data-lucide="file-spreadsheet"></i>
            <span>${file.name} (${(file.size / 1024).toFixed(1)} KB)</span>
            <span class="file-remove" onclick="this.parentElement.remove()"><i data-lucide="x"></i></span>
        `;
        uploadedFilesList.appendChild(fileBadge);
        if (window.lucide) window.lucide.createIcons();

        const reader = new FileReader();
        reader.onload = function(e) {
            try {
                const data = new Uint8Array(e.target.result);
                const workbook = XLSX.read(data, { type: "array" });
                
                // Read first sheet
                const firstSheetName = workbook.SheetNames[0];
                const worksheet = workbook.Sheets[firstSheetName];
                const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

                if (jsonData.length <= 1) {
                    showToast(`파일 '${file.name}'에 데이터가 부족합니다.`, "danger");
                    return;
                }

                const processResult = processExcelRows(jsonData, file.name);
                addedCount += processResult.added;
                duplicateCount += processResult.duplicate;
                
            } catch (err) {
                console.error(err);
                showToast(`파일 '${file.name}' 파싱 오류가 발생했습니다.`, "danger");
            }

            filesProcessed++;
            if (filesProcessed === totalFiles) {
                // Done parsing all files
                saveStateToStorage();
                renderStats();
                renderAggregateTable();
                updateChartData();
                totalOrdersCountEl.textContent = processedOrderIds.size;
                
                showToast(`가져오기 완료! 추가된 데이터: ${addedCount}건, 중복 제외: ${duplicateCount}건`, "success");
            }
        };
        reader.readAsArrayBuffer(file);
    });
}

// Convert Excel dates to string format
function parseExcelDate(excelDateVal) {
    if (!excelDateVal) return "";
    
    // Excel dates are numbers representing days since 1900-01-01
    if (typeof excelDateVal === "number") {
        try {
            const jsDate = new Date((excelDateVal - 25569) * 86400 * 1000);
            if (!isNaN(jsDate.getTime())) {
                return jsDate.toISOString().slice(0, 10);
            }
        } catch (e) {}
    }
    
    // If it's a string representing date
    const dateStr = String(excelDateVal).trim();
    const cleanStr = dateStr.replace(/[^0-9\-\.\/:\s]/g, ""); // strip non-numeric
    
    try {
        const d = new Date(cleanStr);
        if (!isNaN(d.getTime())) {
            return d.toISOString().slice(0, 10);
        }
    } catch(e) {}
    
    return dateStr; // Fallback to raw string
}

// Parse excel titles to indices
function parseHeaders(firstRow) {
    const headers = {
        orderIdIdx: -1,
        productCodeIdx: -1,
        returnReasonIdx: -1,
        detailReasonIdx: -1,
        dateIdx: -1
    };

    firstRow.forEach((colName, index) => {
        if (!colName) return;
        const name = String(colName).trim().replace(/\s+/g, ''); // strip spaces

        // 주문번호 매핑: 주문번호, 주문번호-순번, 원주문번호
        if (name === "주문번호" || name === "주문번호-순번" || name === "원주문번호") {
            headers.orderIdIdx = index;
        }
        // 상품코드 매핑: 상품코드, 스타일넘버, 판매자상품코드, 품목번호
        else if (name === "상품코드" || name === "스타일넘버" || name === "판매자상품코드" || name === "품목번호") {
            headers.productCodeIdx = index;
        }
        // 반품사유 매핑: 사유(부담주체), 반품사유, 반품유형
        else if (name === "사유(부담주체)" || name === "반품사유" || name === "반품유형") {
            // Priority is check, but typically we take whichever is matched.
            // If already filled, we prefer "반품사유" over "사유(부담주체)" etc.
            if (headers.returnReasonIdx === -1 || name === "반품사유") {
                headers.returnReasonIdx = index;
            }
        }
        // 상세사유 매핑
        else if (name === "상세사유" || name === "상세반품사유") {
            headers.detailReasonIdx = index;
        }
        // 날짜 컬럼 매핑
        else if (name === "주문일자" || name === "주문일" || name === "반품일자" || name === "반품일" || name === "접수일자" || name === "접수일" || name === "등록일") {
            headers.dateIdx = index;
        }
    });

    return headers;
}

// Product code strip logic: 33874_ Prefix and _00** suffix
function cleanProductCode(rawCode) {
    if (!rawCode) return "UNKNOWN";
    let code = String(rawCode).trim();
    
    // 1. Remove "33874_" prefix
    code = code.replace(/^33874_/, "");
    
    // 2. Remove trailing "_00**" pattern (e.g. _0001, _0012, etc.)
    code = code.replace(/_00\w{2}$/, "");
    
    return code;
}

// Map a raw return reason text to category index
function classifyReason(reasonText) {
    if (!reasonText) return "etc";
    const txt = String(reasonText).trim();
    
    const categories = ["change", "defect", "size", "material", "color", "wrong"];
    for (let cat of categories) {
        const keywords = mappingRules[cat] || [];
        for (let word of keywords) {
            if (txt.includes(word)) {
                return cat;
            }
        }
    }
    
    return "etc"; // Fallback to etc
}

// Process sheet rows into records
function processExcelRows(rows, fileName) {
    const headerRow = rows[0];
    const headers = parseHeaders(headerRow);
    
    if (headers.orderIdIdx === -1 || headers.productCodeIdx === -1) {
        showToast(`'${fileName}'에서 '주문번호' 또는 '상품코드' 열을 찾을 수 없습니다.`, "danger");
        return { added: 0, duplicate: 0 };
    }

    let added = 0;
    let duplicate = 0;

    // Start parsing from row 2
    for (let r = 1; r < rows.length; r++) {
        const row = rows[r];
        if (!row || row.length === 0) continue;

        const rawOrderId = row[headers.orderIdIdx];
        const rawProductCode = row[headers.productCodeIdx];
        
        if (!rawOrderId || !rawProductCode) continue;

        const orderId = String(rawOrderId).trim();
        const originalProductCode = String(rawProductCode).trim();
        const productCode = cleanProductCode(originalProductCode);

        // Check if Order ID already exists in system to avoid double counting
        if (processedOrderIds.has(orderId)) {
            duplicate++;
            continue;
        }

        const rawReturnReason = headers.returnReasonIdx !== -1 ? String(row[headers.returnReasonIdx] || "").trim() : "";
        const rawDetailReason = headers.detailReasonIdx !== -1 ? String(row[headers.detailReasonIdx] || "").trim() : "";
        const dateRawVal = headers.dateIdx !== -1 ? row[headers.dateIdx] : "";
        const returnDate = parseExcelDate(dateRawVal);

        // Classify using mapping rules
        const category = classifyReason(rawReturnReason);

        // Store record
        returnRecords.push({
            id: Date.now() + Math.random().toString(36).substr(2, 9),
            orderId,
            originalProductCode,
            productCode,
            rawReturnReason,
            detailReturnReason: rawDetailReason,
            date: returnDate,
            category,
            fileName
        });

        // Track Order ID
        processedOrderIds.add(orderId);
        added++;
    }

    return { added, duplicate };
}

// Recalculate categories when mapping configuration changes
function reclassifyRecords() {
    returnRecords.forEach(rec => {
        rec.category = classifyReason(rec.rawReturnReason);
    });
}

// --- Render Functions ---

// Render Statistics Badges
function renderStats() {
    const stats = {
        total: returnRecords.length,
        change: 0,
        defect: 0,
        size: 0,
        material: 0,
        color: 0,
        wrong: 0,
        etc: 0
    };

    returnRecords.forEach(rec => {
        if (stats[rec.category] !== undefined) {
            stats[rec.category]++;
        }
    });

    document.getElementById("statTotalQty").textContent = stats.total.toLocaleString();
    document.getElementById("statReason1").textContent = stats.change.toLocaleString();
    document.getElementById("statReason2").textContent = stats.defect.toLocaleString();
    document.getElementById("statReason3").textContent = stats.size.toLocaleString();
    document.getElementById("statReason4").textContent = stats.material.toLocaleString();
    document.getElementById("statReason5").textContent = stats.color.toLocaleString();
    document.getElementById("statReason6").textContent = stats.wrong.toLocaleString();
    document.getElementById("statReason7").textContent = stats.etc.toLocaleString();
}

// Render Mapping Configuration Fields
function renderMappingConfig() {
    mappingRuleGrid.innerHTML = "";
    
    const categories = [
        { id: "change", label: "단순변심", icon: "smile" },
        { id: "defect", label: "상품불량", icon: "alert-triangle" },
        { id: "size", label: "사이즈불만족", icon: "ruler" },
        { id: "material", label: "재질/소재", icon: "shirt" },
        { id: "color", label: "색상", icon: "palette" },
        { id: "wrong", label: "오배송", icon: "truck" },
        { id: "etc", label: "기타", icon: "help-circle" }
    ];

    categories.forEach(cat => {
        const keywords = mappingRules[cat.id] || [];
        const card = document.createElement("div");
        card.className = "mapping-card";
        card.innerHTML = `
            <label for="mapping-${cat.id}"><i data-lucide="${cat.icon}"></i> ${cat.label}</label>
            <input type="text" id="mapping-${cat.id}" class="input-field" value="${keywords.join(', ')}">
            <span class="mapping-count-badge">현재 등록 문구: ${keywords.length}개</span>
        `;
        mappingRuleGrid.appendChild(card);
    });

    if (window.lucide) window.lucide.createIcons();
}

// Compile aggregation data of style numbers
function compileAggregation() {
    const searchVal = styleSearchInput.value.toLowerCase().trim();
    const styleAggMap = {};

    returnRecords.forEach(rec => {
        const code = rec.productCode;
        if (searchVal && !code.toLowerCase().includes(searchVal)) {
            return;
        }

        if (!styleAggMap[code]) {
            styleAggMap[code] = {
                productCode: code,
                change: 0,
                defect: 0,
                size: 0,
                material: 0,
                color: 0,
                wrong: 0,
                etc: 0,
                total: 0
            };
        }

        styleAggMap[code][rec.category]++;
        styleAggMap[code].total++;
    });

    return Object.values(styleAggMap);
}

// Render Aggregation Table View
function renderAggregateTable() {
    const list = compileAggregation();

    // Sort list
    list.sort((a, b) => {
        let valA = a[activeSort.column];
        let valB = b[activeSort.column];

        // Alphabetical sort for productCode, numbers for count categories
        if (typeof valA === "string") {
            valA = valA.toLowerCase();
            valB = valB.toLowerCase();
            return activeSort.direction === "asc" ? valA.localeCompare(valB) : valB.localeCompare(valA);
        } else {
            return activeSort.direction === "asc" ? valA - valB : valB - valA;
        }
    });

    // Update table body HTML
    if (list.length === 0) {
        aggregateTableBody.innerHTML = `
            <tr>
                <td colspan="9" class="empty-row">${returnRecords.length === 0 ? "데이터를 업로드해 주세요." : "검색 결과가 없습니다."}</td>
            </tr>
        `;
        return;
    }

    aggregateTableBody.innerHTML = "";
    list.forEach(item => {
        const tr = document.createElement("tr");
        if (selectedStyleNumber === item.productCode) {
            tr.className = "selected-row";
        }
        
        tr.innerHTML = `
            <td>${item.productCode}</td>
            <td><span class="count-link ${item.change === 0 ? 'zero-value' : ''}" data-style="${item.productCode}" data-cat="change">${item.change}</span></td>
            <td><span class="count-link ${item.defect === 0 ? 'zero-value' : ''}" data-style="${item.productCode}" data-cat="defect">${item.defect}</span></td>
            <td><span class="count-link ${item.size === 0 ? 'zero-value' : ''}" data-style="${item.productCode}" data-cat="size">${item.size}</span></td>
            <td><span class="count-link ${item.material === 0 ? 'zero-value' : ''}" data-style="${item.productCode}" data-cat="material">${item.material}</span></td>
            <td><span class="count-link ${item.color === 0 ? 'zero-value' : ''}" data-style="${item.productCode}" data-cat="color">${item.color}</span></td>
            <td><span class="count-link ${item.wrong === 0 ? 'zero-value' : ''}" data-style="${item.productCode}" data-cat="wrong">${item.wrong}</span></td>
            <td><span class="count-link ${item.etc === 0 ? 'zero-value' : ''}" data-style="${item.productCode}" data-cat="etc">${item.etc}</span></td>
            <td style="font-weight:700;"><span class="count-link ${item.total === 0 ? 'zero-value' : ''}" data-style="${item.productCode}" data-cat="all">${item.total}</span></td>
        `;
        
        // Add click events to count-links
        tr.querySelectorAll(".count-link").forEach(span => {
            span.addEventListener("click", (e) => {
                e.stopPropagation();
                const style = span.getAttribute("data-style");
                const cat = span.getAttribute("data-cat");
                const val = parseInt(span.textContent);
                if (val > 0) {
                    selectStyleRow(tr, style, cat);
                }
            });
        });

        // Row select click
        tr.addEventListener("click", () => {
            selectStyleRow(tr, item.productCode, "all");
        });

        aggregateTableBody.appendChild(tr);
    });
}

function selectStyleRow(trElement, styleNumber, category) {
    selectedStyleNumber = styleNumber;
    
    // Remove other row selections
    const rows = aggregateTableBody.querySelectorAll("tr");
    rows.forEach(r => r.classList.remove("selected-row"));
    trElement.classList.add("selected-row");

    // Show Detail View Panel
    showDetailPanel(styleNumber, category);
    updateChartData(styleNumber);
}

// Show Detail Panel below Table
function showDetailPanel(styleNumber, category = "all") {
    detailPanel.style.display = "block";
    detailStyleNumberEl.textContent = styleNumber + (category !== "all" ? ` (${categoryMeta[category].name})` : "");
    
    // Filter records for that style number and category
    const filtered = returnRecords.filter(rec => {
        const matchesStyle = rec.productCode === styleNumber;
        const matchesCat = category === "all" || rec.category === category;
        return matchesStyle && matchesCat;
    });

    if (filtered.length === 0) {
        detailTableBody.innerHTML = `<tr><td colspan="6" class="empty-row">데이터가 존재하지 않습니다.</td></tr>`;
        return;
    }

    detailTableBody.innerHTML = "";
    filtered.forEach(rec => {
        const tr = document.createElement("tr");
        
        // Priority rule for display text:
        // "상세사유 를 우선 표시해주시면 됩니다. 만일 상세사유가 공란이라면 그때 반품유형(rawReturnReason) 내용을 표시해주면 됩니다."
        const displayReason = rec.detailReturnReason && rec.detailReturnReason.trim() !== "" 
            ? rec.detailReturnReason 
            : rec.rawReturnReason;

        const categoryName = categoryMeta[rec.category]?.name || "기타";

        tr.innerHTML = `
            <td>${rec.orderId}</td>
            <td>${rec.originalProductCode}</td>
            <td><span class="badge" style="background-color:${categoryMeta[rec.category]?.color || '#555'}15; color:${categoryMeta[rec.category]?.color || '#555'}">${categoryName}</span></td>
            <td><strong>${displayReason}</strong></td>
            <td>${rec.date || "-"}</td>
            <td style="font-size: 11px; color: var(--text-muted);">${rec.fileName}</td>
        `;
        detailTableBody.appendChild(tr);
    });

    // Auto-scroll detail panel into view smoothly
    detailPanel.scrollIntoView({ behavior: 'smooth' });
}

// Helper to generate chart labels with counts
function getFormattedLabels(counts) {
    const baseLabels = Object.values(categoryMeta).map(c => c.name);
    return baseLabels.map((name, idx) => {
        const count = counts[idx] || 0;
        return `${name} (${count})`;
    });
}

// --- Chart.js Data Visualization ---
function initChart() {
    const ctx = document.getElementById("returnReasonChart").getContext("2d");
    
    // Gather values
    const chartData = getChartCounts(selectedStyleNumber);
    const labels = getFormattedLabels(chartData);
    const colors = Object.values(categoryMeta).map(c => c.color);
    
    const isDark = !document.body.classList.contains("light-theme");
    const gridColor = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)";
    const textColor = isDark ? "#94a3b8" : "#475569";

    const config = {
        type: currentChartType,
        data: {
            labels: labels,
            datasets: [{
                data: chartData,
                backgroundColor: colors,
                borderColor: isDark ? "#121b2e" : "#ffffff",
                borderWidth: currentChartType === "doughnut" ? 2 : 0,
                hoverOffset: 15
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: currentChartType === "doughnut" ? "bottom" : "top",
                    labels: {
                        color: textColor,
                        font: {
                            family: "Pretendard",
                            size: 11
                        },
                        padding: 16
                    }
                },
                tooltip: {
                    backgroundColor: isDark ? "#1e293b" : "#ffffff",
                    titleColor: isDark ? "#ffffff" : "#000000",
                    bodyColor: isDark ? "#94a3b8" : "#475569",
                    borderColor: "var(--border-glass)",
                    borderWidth: 1,
                    padding: 12,
                    callbacks: {
                        label: function(context) {
                            const val = context.raw || 0;
                            const total = context.dataset.data.reduce((a,b) => a+b, 0);
                            const pct = total > 0 ? ((val / total) * 100).toFixed(1) : 0;
                            return ` ${context.label}: ${val}건 (${pct}%)`;
                        }
                    }
                }
            }
        }
    };

    if (currentChartType === "bar") {
        config.options.scales = {
            x: {
                grid: { color: gridColor },
                ticks: { color: textColor, font: { family: "Pretendard" } }
            },
            y: {
                beginAtZero: true,
                grid: { color: gridColor },
                ticks: { color: textColor, font: { family: "Pretendard" } }
            }
        };
    }

    chartInstance = new Chart(ctx, config);
}

function getChartCounts(styleNumber = null) {
    const counts = { change: 0, defect: 0, size: 0, material: 0, color: 0, wrong: 0, etc: 0 };
    const searchVal = styleSearchInput.value.toLowerCase().trim();

    returnRecords.forEach(rec => {
        // Filter by selected style row or searched text
        if (styleNumber && rec.productCode !== styleNumber) return;
        if (!styleNumber && searchVal && !rec.productCode.toLowerCase().includes(searchVal)) return;

        counts[rec.category]++;
    });

    return [counts.change, counts.defect, counts.size, counts.material, counts.color, counts.wrong, counts.etc];
}

function updateChartData(styleNumber = null) {
    if (!chartInstance) return;
    const counts = getChartCounts(styleNumber);
    chartInstance.data.datasets[0].data = counts;
    chartInstance.data.labels = getFormattedLabels(counts);
    chartInstance.update();
}

// --- Advanced styled Excel Generation & Export using ExcelJS ---
async function exportExcelData(isPeriodFilter = false) {
    if (returnRecords.length === 0) {
        showToast("다운로드할 데이터가 존재하지 않습니다.", "danger");
        return;
    }

    let recordsToExport = [...returnRecords];
    let filterSubtitle = "전체 누적 반품 집계 리스트";

    if (isPeriodFilter) {
        const start = startDateInput.value;
        const end = endDateInput.value;
        
        if (!start || !end) {
            showToast("기간 설정을 위해 시작일과 종료일을 입력해주세요.", "danger");
            return;
        }

        recordsToExport = returnRecords.filter(rec => {
            if (!rec.date) return false;
            return rec.date >= start && rec.date <= end;
        });

        if (recordsToExport.length === 0) {
            showToast("선택된 기간 내 반품 데이터가 없습니다.", "danger");
            return;
        }
        filterSubtitle = `기간별 반품 집계 리스트 (${start} ~ ${end})`;
    }

    // 1. Compile aggregation for filtered records
    const localAgg = {};
    recordsToExport.forEach(rec => {
        const code = rec.productCode;
        if (!localAgg[code]) {
            localAgg[code] = {
                productCode: code,
                change: 0, defect: 0, size: 0, material: 0, color: 0, wrong: 0, etc: 0, total: 0
            };
        }
        localAgg[code][rec.category]++;
        localAgg[code].total++;
    });

    // 2. Sort aggregate list: Descending by Product Code (내림차순의 상품코드별)
    const sortedAggList = Object.values(localAgg).sort((a, b) => b.productCode.localeCompare(a.productCode));

    // 3. Create Workbook & Sheet using ExcelJS
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('반품 사유 분석');

    // Enable Grid Lines explicitly
    worksheet.views = [{ showGridLines: true }];

    // 4. Write Sheet Titles & Metadata
    worksheet.mergeCells('A1:I1');
    const mainTitleCell = worksheet.getCell('A1');
    mainTitleCell.value = '고객 반품 사유 분석 보고서';
    mainTitleCell.font = { name: '맑은 고딕', size: 16, bold: true, color: { argb: 'FFFFFFFF' } };
    mainTitleCell.alignment = { vertical: 'middle', horizontal: 'center' };
    mainTitleCell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF1E1B4B' } // Deep indigo header
    };
    worksheet.getRow(1).height = 40;

    // Row 2: Subtitle/Period
    worksheet.mergeCells('A2:I2');
    const subTitleCell = worksheet.getCell('A2');
    subTitleCell.value = `${filterSubtitle}  (최종 업데이트: ${lastUpdateDate || '-'})`;
    subTitleCell.font = { name: '맑은 고딕', size: 10, italic: true, color: { argb: 'FF475569' } };
    subTitleCell.alignment = { vertical: 'middle', horizontal: 'left' };
    worksheet.getRow(2).height = 20;

    // Row 3: Admin Memo Box
    worksheet.mergeCells('A3:I3');
    const memoCell = worksheet.getCell('A3');
    memoCell.value = `[메모] ${memoText || '등록된 메모 내용이 없습니다.'}`;
    memoCell.font = { name: '맑은 고딕', size: 10, color: { argb: 'FF1E293B' } };
    memoCell.alignment = { vertical: 'top', horizontal: 'left', wrapText: true };
    memoCell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFF1F5F9' } // Light slate grey background for memo
    };
    worksheet.getRow(3).height = 40;

    // Row 4: Category Totals Title
    worksheet.mergeCells('A5:C5');
    const totalTitleCell = worksheet.getCell('A5');
    totalTitleCell.value = '전체 반품 항목별 집계수량';
    totalTitleCell.font = { name: '맑은 고딕', size: 11, bold: true };
    
    // Write sums in rows 6 to 12
    const totalCounts = { change: 0, defect: 0, size: 0, material: 0, color: 0, wrong: 0, etc: 0, total: 0 };
    recordsToExport.forEach(rec => {
        totalCounts[rec.category]++;
        totalCounts.total++;
    });

    const categoryRows = [
        ['단순변심', totalCounts.change],
        ['상품불량', totalCounts.defect],
        ['사이즈불만족', totalCounts.size],
        ['재질/소재', totalCounts.material],
        ['색상', totalCounts.color],
        ['오배송', totalCounts.wrong],
        ['기타', totalCounts.etc],
        ['총계', totalCounts.total]
    ];

    categoryRows.forEach((item, idx) => {
        const rowNum = 6 + idx;
        worksheet.getCell(`A${rowNum}`).value = item[0];
        worksheet.getCell(`B${rowNum}`).value = item[1];
        
        // Styles
        worksheet.getCell(`A${rowNum}`).font = { name: '맑은 고딕', size: 9, bold: item[0] === '총계' };
        worksheet.getCell(`B${rowNum}`).font = { name: '맑은 고딕', size: 9, bold: item[0] === '총계' };
        worksheet.getCell(`B${rowNum}`).numFmt = '#,##0';
        worksheet.getCell(`A${rowNum}`).border = { bottom: { style: 'thin', color: { argb: 'FFD1D5DB' } } };
        worksheet.getCell(`B${rowNum}`).border = { bottom: { style: 'thin', color: { argb: 'FFD1D5DB' } } };

        if (item[0] === '총계') {
            worksheet.getCell(`A${rowNum}`).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
            worksheet.getCell(`B${rowNum}`).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
        }
    });

    // 5. Draw and Embed Chart
    try {
        // Build a temporary chart image from the canvas
        // Wait, make sure we only capture the canvas image
        const canvas = document.getElementById("returnReasonChart");
        const chartBase64 = canvas.toDataURL("image/png");
        const base64Data = chartBase64.replace(/^data:image\/png;base64,/, "");

        const imageId = workbook.addImage({
            base64: base64Data,
            extension: 'png',
        });

        // Insert chart in columns D to I, rows 5 to 14
        worksheet.addImage(imageId, {
            tl: { col: 3, row: 4 }, // Col D, Row 5 (zero-indexed: col 3, row 4)
            br: { col: 9, row: 14 } // Col J, Row 15
        });
    } catch (e) {
        console.error("Excel Chart Integration Error: ", e);
    }

    // 6. Write Aggregated Table starting from Row 16
    const startRow = 16;
    worksheet.getRow(startRow).height = 26;

    // Headers
    const aggHeaders = ['상품코드', '단순변심', '상품불량', '사이즈불만족', '재질/소재', '색상', '오배송', '기타', '누적 합계'];
    aggHeaders.forEach((h, idx) => {
        const colLetter = String.fromCharCode(65 + idx); // A, B, C...
        const cell = worksheet.getCell(`${colLetter}${startRow}`);
        cell.value = h;
        cell.font = { name: '맑은 고딕', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
        cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FF4F46E5' } // Blue-indigo header
        };
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
        cell.border = {
            top: { style: 'thin', color: { argb: 'FF3730A3' } },
            bottom: { style: 'medium', color: { argb: 'FF3730A3' } },
            left: { style: 'thin', color: { argb: 'FF818CF8' } },
            right: { style: 'thin', color: { argb: 'FF818CF8' } }
        };
    });

    // Data rows
    let currentExcelRow = startRow + 1;
    sortedAggList.forEach(item => {
        worksheet.getRow(currentExcelRow).height = 20;

        const rowValues = [
            item.productCode,
            item.change,
            item.defect,
            item.size,
            item.material,
            item.color,
            item.wrong,
            item.etc,
            item.total
        ];

        rowValues.forEach((val, colIdx) => {
            const colLetter = String.fromCharCode(65 + colIdx);
            const cell = worksheet.getCell(`${colLetter}${currentExcelRow}`);
            cell.value = val;
            cell.font = { name: '맑은 고딕', size: 9 };
            cell.border = {
                bottom: { style: 'thin', color: { argb: 'FFE5E7EB' } },
                left: { style: 'thin', color: { argb: 'FFE5E7EB' } },
                right: { style: 'thin', color: { argb: 'FFE5E7EB' } }
            };

            // Formatting & Alignment
            if (colIdx === 0) {
                cell.alignment = { vertical: 'middle', horizontal: 'left' };
                cell.font = { name: '맑은 고딕', size: 9, bold: true };
            } else {
                cell.alignment = { vertical: 'middle', horizontal: 'right' };
                cell.numFmt = '#,##0';
            }

            // Total highlight
            if (colIdx === 8) {
                cell.font = { name: '맑은 고딕', size: 9, bold: true, color: { argb: 'FF4F46E5' } };
                cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF5F3FF' } };
            }

            // Zebra styling
            if (currentExcelRow % 2 === 0 && colIdx !== 8) {
                cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFBFBFE' } };
            }
        });

        currentExcelRow++;
    });

    // Auto-fit column widths
    worksheet.columns.forEach((col, idx) => {
        let maxLen = 10;
        worksheet.eachRow({ includeEmpty: false }, (row, rowNum) => {
            if (rowNum >= startRow) { // Only sample values from aggregates section
                const cell = row.getCell(idx + 1);
                if (cell && cell.value) {
                    const len = String(cell.value).length;
                    if (len > maxLen) maxLen = len;
                }
            }
        });
        col.width = maxLen + 4;
    });

    // 7. Write Workbook to stream and trigger file download
    try {
        const buffer = await workbook.xlsx.writeBuffer();
        const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        const formattedDate = new Date().toISOString().slice(0, 10);
        const filePrefix = isPeriodFilter ? `PeriodReturns_${startDateInput.value}_to_${endDateInput.value}` : 'CumulativeReturns';
        a.download = `ReturnFlow_${filePrefix}_${formattedDate}.xlsx`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
        showToast("엑셀 보고서 다운로드가 성공적으로 처리되었습니다.", "success");
    } catch (e) {
        console.error("Excel Generation Error: ", e);
        showToast("엑셀 파일 빌드 중 오류가 발생했습니다.", "danger");
    }
}
