// Initialize jsPDF
const { jsPDF } = window.jspdf;

// Supabase configuration
const supabaseUrl = "https://hzhsadmbsrrtpiiienuf.supabase.co";
const supabaseKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imh6aHNhZG1ic3JydHBpaWllbnVmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTk0Nzg0OTgsImV4cCI6MjA3NTA1NDQ5OH0.VSkwJf0XXaffPr7RtJD4JrIzqDq5QIsP9e24BCyF2mM";
const supabase = window.supabase.createClient(supabaseUrl, supabaseKey);

// Currency symbols mapping
const currencySymbols = {
    USD: "$",
    ZWL: "Z$",
};

// Application state
let receipts = [];
let clients = [];
let users = [];
let settings = {
    businessName: "ZEHSSCWU",
    businessAddress: "PO BOX CY 95, \nCAUSEWAY\nHARARE",
    businessPhone: "(0242) 700 902",
    defaultCurrency: "USD"
};
let currentUser = null;
let userRole = "staff";

// DOM elements
const tabElements = document.querySelectorAll(".tab");
const tabContentElements = document.querySelectorAll(".tab-content");
const clientSelect = document.getElementById("client-select");
const receiptNumber = document.getElementById("receipt-number");
const receiptDate = document.getElementById("receipt-date");
const currencySelect = document.getElementById("currency");
const receiptAuthor = document.getElementById("receipt-author");
const itemsBody = document.getElementById("items-body");
const addItemBtn = document.getElementById("add-item");
const totalAmount = document.getElementById("total-amount");
const currencySymbol = document.getElementById("currency-symbol");
const previewReceiptBtn = document.getElementById("preview-receipt");
const downloadReceiptBtn = document.getElementById("download-receipt");
const saveReceiptBtn = document.getElementById("save-receipt");
const clientList = document.getElementById("client-list");
const addClientBtn = document.getElementById("add-client");
const historyBody = document.getElementById("history-body");
const applyFiltersBtn = document.getElementById("apply-filters");
const downloadHistoryBtn = document.getElementById("download-history");
const exportDataBtn = document.getElementById("export-data");
const currentDateElement = document.getElementById("current-date");
const currentUserElement = document.getElementById("current-user");
const logoutBtn = document.getElementById("logout-btn");
const bulkDownloadBtn = document.getElementById("bulk-download");
const selectAllCheckbox = document.getElementById("select-all-checkbox");
const generateReportBtn = document.getElementById("generate-report");
const downloadReportBtn = document.getElementById("download-report");

// Initialize the app
document.addEventListener("DOMContentLoaded", async function () {
    await initializeApp();
});

async function initializeApp() {
    // Check authentication
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
        window.location.href = "login.html";
        return;
    }

    currentUser = session.user;

    // Set current date
    const now = new Date();
    currentDateElement.textContent = now.toLocaleDateString("en-US", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
    });

    // Set receipt date to today
    receiptDate.valueAsDate = now;

    // Load user data and role
    await loadUserData();

    // Generate receipt number
    await generateReceiptNumber();

    // Load initial data
    await loadClients();
    await loadUsers();
    await loadReceiptHistory();
    await updateDashboard();

    // Set up event listeners
    setupEventListeners();

    // Load company logo preview
    // loadLogoPreview();//
}

async function loadUserData() {
    try {
        console.log("🔍 Loading user data for:", currentUser.email);

        // Get user data from custom users table
        const { data: userData, error } = await supabase
            .from("users")
            .select("name, role")
            .eq("id", currentUser.id)
            .single();

        console.log("📊 User data from database:", userData);

        if (error) {
            console.error("❌ Error loading user data:", error);
            // Fallback to basic info
            userRole = "staff";
            currentUserElement.textContent = `Welcome, ${currentUser.email} (${userRole})`;
            return;
        }

        if (userData) {
            userRole = userData.role;
            const displayName = userData.name || currentUser.email;

            console.log("✅ Setting user role to:", userRole);
            console.log("✅ Setting display name to:", displayName);

            // Update the UI
            currentUserElement.textContent = `Welcome, ${displayName} (${userRole})`;

            // Show/hide user management based on role
            if (userRole === "admin") {
                document.getElementById("user-management-section").style.display = "block";
                console.log("👑 Admin privileges enabled");
            } else {
                document.getElementById("user-management-section").style.display = "none";
                console.log("👤 Staff privileges only");
            }
        } else {
            console.warn("⚠️ No user data found in custom table");
            userRole = "staff";
            currentUserElement.textContent = `Welcome, ${currentUser.email} (${userRole})`;
        }
    } catch (error) {
        console.error("💥 Error in loadUserData:", error);
        userRole = "staff";
        currentUserElement.textContent = `Welcome, ${currentUser.email}`;
    }
}



function setupEventListeners() {
    // Tab switching
    tabElements.forEach((tab) => {
        tab.addEventListener("click", () => {
            const tabId = tab.getAttribute("data-tab");

            // Update active tab
            tabElements.forEach((t) => t.classList.remove("active"));
            tab.classList.add("active");

            // Update active content
            tabContentElements.forEach((content) => {
                content.classList.remove("active");
                if (content.id === tabId) {
                    content.classList.add("active");

                    // Refresh data when switching to certain tabs
                    if (tabId === "dashboard") {
                        updateDashboard();
                    } else if (tabId === "history") {
                        loadReceiptHistory();
                    } else if (tabId === "reports") {
                        loadReportAuthors();
                    }
                }
            });
        });
    });

    // Add item row
    addItemBtn.addEventListener("click", addItemRow);

    // Calculate totals when item inputs change
    itemsBody.addEventListener("input", calculateTotal);

    // Currency change
    currencySelect.addEventListener("change", updateCurrencyDisplay);

    // Preview receipt
    previewReceiptBtn.addEventListener("click", previewReceipt);

    // Download receipt as PDF
    downloadReceiptBtn.addEventListener("click", downloadReceiptPDF);

    // Save receipt
    saveReceiptBtn.addEventListener("click", saveReceipt);


    // Add client
    addClientBtn.addEventListener("click", addClient);

    // Apply filters
    applyFiltersBtn.addEventListener("click", loadReceiptHistory);

    // Download history as PDF
    downloadHistoryBtn.addEventListener("click", downloadHistoryPDF);

    // Export data as CSV
    exportDataBtn.addEventListener("click", exportDataCSV);

    // Bulk download
    bulkDownloadBtn.addEventListener("click", bulkDownloadReceipts);

    // Select all checkbox
    selectAllCheckbox.addEventListener("change", toggleSelectAllReceipts);

    // Report generation
    generateReportBtn.addEventListener("click", generateFinancialReport);
    downloadReportBtn.addEventListener("click", downloadReportPDF);

    document.getElementById("clear-generate-tab").addEventListener("click", () => {
        if (confirm("Clear current receipt form? Unsaved data will be lost.")) {
            resetReceiptForm();
        }
    });

    // Report period change
    document.getElementById("report-period").addEventListener("change", function () {
        document.getElementById("custom-range").style.display = this.value === "custom" ? "block" : "none";
    });

    // Client email validation
    document.getElementById("client-email").addEventListener("blur", validateClientEmail);

    // Settings event listeners
    document.getElementById("add-user").addEventListener("click", addUser);
    document.getElementById("export-all-data").addEventListener("click", exportAllData);
    document.getElementById("import-data").addEventListener("click", importData);
    document.getElementById("reset-data").addEventListener("click", resetData);

    // Logout
    logoutBtn.addEventListener("click", async function () {
        await supabase.auth.signOut();
        localStorage.removeItem("supabaseUser");
        window.location.href = "login.html";
    });
}

// Generate random alphanumeric string
function generateRandomSuffix(length = 4) {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let result = '';
    for (let i = 0; i < length; i++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
}

// Generate atomic receipt number
// Generate atomic receipt number
async function generateReceiptNumber() {
    try {
        // Get current year
        const currentYear = new Date().getFullYear();

        // Get the next sequence number for this year
        const { data: sequenceData, error: sequenceError } = await supabase
            .rpc('get_next_receipt_sequence', { receipt_year: currentYear });

        if (sequenceError) throw sequenceError;

        const sequenceNumber = sequenceData || 1;
        const randomSuffix = generateRandomSuffix(4);

        // Format: ZEH-R-2025-0001-XXXX
        const receiptNum = `ZEH-R-${currentYear}-${sequenceNumber.toString().padStart(4, '0')}-${randomSuffix}`;

        receiptNumber.value = receiptNum;
    } catch (error) {
        console.error("Error generating receipt number:", error);
        // Fallback: simple timestamp-based number
        const currentYear = new Date().getFullYear();
        const timestamp = Date.now().toString().slice(-4);
        const randomSuffix = generateRandomSuffix(4);
        receiptNumber.value = `ZEH-R-${currentYear}-${timestamp}-${randomSuffix}`;
    }
}

function updateCurrencyDisplay() {
    const currency = currencySelect.value;
    currencySymbol.textContent = currencySymbols[currency] || "$";
}

async function loadUsers() {
    try {
        const { data, error } = await supabase
            .from("users")
            .select("*")
            .eq("active", true)
            .order("name");

        if (error) throw error;

        users = data || [];

        // Clear existing options
        receiptAuthor.innerHTML = "";
        document.getElementById("filter-author").innerHTML = '<option value="">All Authors</option>';
        document.getElementById("report-author").innerHTML = '<option value="all">All Authors</option>';

        // Add users to dropdowns
        users.forEach((user) => {
            if (user.active) {
                const option = document.createElement("option");
                option.value = user.id;
                option.textContent = user.name;
                if (user.id === currentUser.id) {
                    option.selected = true;
                }
                receiptAuthor.appendChild(option);

                const filterOption = document.createElement("option");
                filterOption.value = user.id;
                filterOption.textContent = user.name;
                document.getElementById("filter-author").appendChild(filterOption);

                const reportOption = document.createElement("option");
                reportOption.value = user.id;
                reportOption.textContent = user.name;
                document.getElementById("report-author").appendChild(reportOption);
            }
        });

        // Update user list display
        updateUserList();
    } catch (error) {
        console.error("Error loading users:", error);
    }
}

function updateUserList() {
    const userList = document.getElementById("user-list");
    userList.innerHTML = "";

    if (users.length === 0) {
        userList.innerHTML = "<p>No users found</p>";
        return;
    }

    users.forEach((user) => {
        const userCard = document.createElement("div");
        userCard.className = "user-card";

        const roleClass = `role-${user.role}`;

        userCard.innerHTML = `
      <div class="client-name">${user.name}</div>
      <div class="user-role ${roleClass}">${user.role.toUpperCase()}</div>
      <div class="client-email">${user.email}</div>
      <div class="action-buttons">
        ${user.id !== currentUser.id
                ? `<button class="btn-danger" onclick="deleteUser('${user.id}')">Delete</button>`
                : '<span style="color: #666;">Current User</span>'
            }
      </div>
    `;
        userList.appendChild(userCard);
    });
}

async function addUser() {
    const name = document.getElementById("new-user-name").value;
    const email = document.getElementById("new-user-email").value;
    const role = document.getElementById("new-user-role").value;

    if (!name || !email) {
        alert("User name and email are required");
        return;
    }

    if (!isValidEmail(email)) {
        alert("Please enter a valid email address");
        return;
    }

    // Clear and simple instructions
    const message = `
🎯 NEW USER SETUP: ${name}

📧 Email: ${email}
👤 Role: ${role}

📝 INSTRUCTIONS:
1. Tell ${name} to visit the login page
2. Click "Sign Up" button
3. Enter their email: ${email}
4. Create their password
5. They will be automatically added to the system

✅ The user will appear in the users list once they complete signup.
  `;

    alert(message);

    // Reset form
    document.getElementById("new-user-name").value = "";
    document.getElementById("new-user-email").value = "";
}

async function deleteUser(userId) {
    if (confirm("Are you sure you want to delete this user?")) {
        try {
            const { error } = await supabase
                .from("users")
                .update({ active: false })
                .eq("id", userId);

            if (error) throw error;

            await loadUsers();
            alert("User deleted successfully!");
        } catch (error) {
            console.error("Error deleting user:", error);
            alert("Error deleting user: " + error.message);
        }
    }
}

async function loadClients() {
    try {
        const { data, error } = await supabase
            .from("clients")
            .select("*")
            .order("name");

        if (error) throw error;

        clients = data || [];

        // Clear existing options
        clientSelect.innerHTML = '<option value="">-- Select Client --</option>';
        document.getElementById("filter-client").innerHTML = '<option value="">All Clients</option>';

        // Add clients to dropdowns
        clients.forEach((client) => {
            const option = document.createElement("option");
            option.value = client.id;
            option.textContent = client.name;
            clientSelect.appendChild(option);

            const filterOption = document.createElement("option");
            filterOption.value = client.id;
            filterOption.textContent = client.name;
            document.getElementById("filter-client").appendChild(filterOption);
        });

        // Update client list display
        updateClientList();
    } catch (error) {
        console.error("Error loading clients:", error);
    }
}

function updateClientList() {
    clientList.innerHTML = "";

    if (clients.length === 0) {
        clientList.innerHTML = "<p>No clients added yet.</p>";
        return;
    }

    clients.forEach((client) => {
        const clientCard = document.createElement("div");
        clientCard.className = "client-card";
        clientCard.innerHTML = `
      <div class="client-name">${client.name}</div>
      <div class="client-email">${client.email || "No email"}</div>
      <div class="client-phone">${client.phone || "No phone"}</div>
      <div class="client-address">${client.address || "No address"}</div>
      ${client.tax_id ? `<div class="client-tax-id">Tax ID: ${client.tax_id}</div>` : ""}
      <div class="client-category">Category: ${client.category || "individual"}</div>
      <div class="action-buttons">
        <button class="btn-danger" onclick="deleteClient('${client.id}')">Delete</button>
      </div>
    `;
        clientList.appendChild(clientCard);
    });
}

function addItemRow() {
    const newRow = document.createElement("tr");
    newRow.innerHTML = `
    <td><input type="text" class="item-desc" placeholder="Item description"></td>
    <td><input type="number" class="item-qty" value="1" min="1"></td>
    <td><input type="number" class="item-price" value="0.00" step="0.01" min="0"></td>
    <td class="item-amount">0.00</td>
    <td><button type="button" class="btn-danger remove-item">Remove</button></td>
  `;
    itemsBody.appendChild(newRow);

    // Add event listener to the remove button
    newRow.querySelector(".remove-item").addEventListener("click", function () {
        this.closest("tr").remove();
        calculateTotal();
    });
}

function calculateTotal() {
    let total = 0;
    const rows = itemsBody.querySelectorAll("tr");

    rows.forEach((row) => {
        const qty = parseFloat(row.querySelector(".item-qty").value) || 0;
        const price = parseFloat(row.querySelector(".item-price").value) || 0;
        const amount = qty * price;

        row.querySelector(".item-amount").textContent = amount.toFixed(2);
        total += amount;
    });

    totalAmount.textContent = total.toFixed(2);
}

function validateClientEmail() {
    const emailInput = document.getElementById("client-email");
    const validationMessage = document.getElementById("email-validation-message");
    const email = emailInput.value.trim();

    if (email === "") {
        validationMessage.style.display = "none";
        return true;
    }

    if (!isValidEmail(email)) {
        validationMessage.style.display = "block";
        return false;
    }

    validationMessage.style.display = "none";
    return true;
}

function isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
}

async function addClient() {
    const name = document.getElementById("client-name").value;
    const email = document.getElementById("client-email").value;
    const phone = document.getElementById("client-phone").value;
    const address = document.getElementById("client-address").value;
    const taxId = document.getElementById("client-tax-id").value;
    const category = document.getElementById("client-category").value;

    if (!name) {
        alert("Client name is required");
        return;
    }

    if (email && !validateClientEmail()) {
        return;
    }

    try {
        const { data, error } = await supabase
            .from("clients")
            .insert([{
                name: name,
                email: email,
                phone: phone,
                address: address,
                tax_id: taxId,
                category: category,
                created_by: currentUser.id,
            }])
            .select();

        if (error) throw error;

        // Update UI
        await loadClients();

        // Reset form
        document.getElementById("client-name").value = "";
        document.getElementById("client-email").value = "";
        document.getElementById("client-phone").value = "";
        document.getElementById("client-address").value = "";
        document.getElementById("client-tax-id").value = "";

        // Update dashboard
        await updateDashboard();

        alert("Client added successfully!");
    } catch (error) {
        console.error("Error adding client:", error);
        alert("Error adding client: " + error.message);
    }
}

async function deleteClient(clientId) {
    if (confirm("Are you sure you want to delete this client?")) {
        try {
            // Check if client has receipts
            const { data: receiptsData, error: receiptsError } = await supabase
                .from("receipts")
                .select("id")
                .eq("client_id", clientId)
                .limit(1);

            if (receiptsError) throw receiptsError;

            if (receiptsData && receiptsData.length > 0) {
                alert("Cannot delete client with existing receipts. Please delete the receipts first.");
                return;
            }

            const { error } = await supabase
                .from("clients")
                .delete()
                .eq("id", clientId);

            if (error) throw error;

            await loadClients();
            await updateDashboard();
            alert("Client deleted successfully!");
        } catch (error) {
            console.error("Error deleting client:", error);
            alert("Error deleting client: " + error.message);
        }
    }
}

// Receipt preview and generation functions
async function previewReceipt() {
    const clientId = clientSelect.value;
    const client = clients.find((c) => c.id == clientId);
    const authorId = receiptAuthor.value;
    const author = users.find((u) => u.id == authorId);

    if (!client) {
        alert("Please select a client");
        return;
    }

    // Update preview elements
    const previewHeader = document.querySelector(".receipt-header");

    // Add logo to preview
    const logoContainer = document.getElementById("preview-logo-container");
    logoContainer.innerHTML = "";
    const logo = new Image();
    logo.src = "images/logo.jpg";
    logo.onload = function () {
        logo.style.maxHeight = "60px";
        logo.style.maxWidth = "200px";
        logoContainer.appendChild(logo);
    };
    logo.onerror = function () {
        // If logo doesn't exist, just show the text header
        logoContainer.innerHTML = "<h2>RECEIPT</h2>";
    };

    document.getElementById("preview-receipt-number").textContent = `Receipt #: ${receiptNumber.value}`;
    document.getElementById("preview-date").textContent = `Date: ${receiptDate.value}`;
    document.getElementById("preview-client").textContent = client.name;
    document.getElementById("preview-address").textContent = client.address || "No address provided";
    document.getElementById("preview-payment-method").textContent = document.getElementById("payment-method").value;
    document.getElementById("preview-reference").textContent = document.getElementById("reference-number").value || "N/A";
    document.getElementById("preview-author").textContent = author ? author.name : "Unknown";
    document.getElementById("preview-notes").textContent = document.getElementById("notes").value || "No additional notes";
    document.getElementById("preview-total").textContent = totalAmount.textContent;

    const currency = currencySelect.value;
    document.getElementById("preview-currency-symbol").textContent = currencySymbols[currency] || "$";

    // Update items in preview
    const previewItems = document.getElementById("preview-items");
    previewItems.innerHTML = "";

    const rows = itemsBody.querySelectorAll("tr");
    rows.forEach((row) => {
        const desc = row.querySelector(".item-desc").value;
        const qty = row.querySelector(".item-qty").value;
        const price = parseFloat(row.querySelector(".item-price").value).toFixed(2);
        const amount = (parseFloat(qty) * parseFloat(price)).toFixed(2);

        if (desc) {
            const itemRow = document.createElement("tr");
            itemRow.innerHTML = `
        <td>${desc}</td>
        <td>${qty}</td>
        <td>${currencySymbols[currency] || "$"}${price}</td>
        <td>${currencySymbols[currency] || "$"}${amount}</td>
      `;
            previewItems.appendChild(itemRow);
        }
    });

    // Add signature preview
    const signatureContainer = document.getElementById("preview-signature-container");
    signatureContainer.innerHTML = "";
    if (author) {
        const signature = new Image();
        // Use encodeURI to handle spaces in filenames
        signature.src = `images/signatures/${encodeURIComponent(author.name)}.jpg`;

        signature.onload = function () {
            signature.className = "signature-preview";
            signatureContainer.innerHTML = "<p><strong>Authorized Signature:</strong></p>";
            signatureContainer.appendChild(signature);
        };

        signature.onerror = function () {
            // Fallback: Show signature line (this is what's currently showing)
            signatureContainer.innerHTML = `
      <p><strong>Authorized Signature:</strong></p>
      <div style="border-bottom: 2px solid #000; width: 200px; margin: 10px 0;"></div>
      <p>${author.name}</p>
    `;
        };
    }

    // Show the preview
    document.getElementById("receipt-preview").style.display = "block";
}

async function downloadReceiptPDF() {
    const clientId = clientSelect.value;
    const client = clients.find((c) => c.id == clientId);
    const authorId = receiptAuthor.value;
    const author = users.find((u) => u.id == authorId);

    if (!client) {
        alert("Please select a client");
        return;
    }

    const currency = currencySelect.value;
    const symbol = currencySymbols[currency] || "$";

    const doc = new jsPDF();

    // Set font to Times New Roman
    doc.setFont("Times");
    doc.setFontSize(12);

    let yPosition = 20;

    // Add logo if exists
    try {
        const logoResponse = await fetch("images/logo.jpg");
        if (logoResponse.ok) {
            const logoBlob = await logoResponse.blob();
            const logoUrl = URL.createObjectURL(logoBlob);
            doc.addImage(logoUrl, "JPG", 80, yPosition, 50, 25);
            yPosition += 35;
        } else {
            yPosition += 10;
        }
    } catch (e) {
        console.log("Logo not found, proceeding without logo");
        yPosition += 10;
    }

    // Add receipt header
    doc.setFontSize(20);
    doc.text("RECEIPT", 105, yPosition, { align: "center" });
    yPosition += 10;

    doc.setFontSize(12);
    doc.text(`Receipt No: ${receiptNumber.value}`, 105, yPosition, { align: "center" });
    yPosition += 5;
    doc.text(`Date: ${receiptDate.value}`, 105, yPosition, { align: "center" });
    yPosition += 15;

    // Add from and to sections
    doc.text("From:", 20, yPosition);
    const fromLines = doc.splitTextToSize(
        `ZEHSSCWU\nPO BOX CY 95, \nCAUSEWAY\nHARARE\nPhone: (0242) 700 902`,
        80
    );
    doc.text(fromLines, 20, yPosition + 5);

    doc.text("To:", 120, yPosition);
    const toLines = doc.splitTextToSize(
        `${client.name}\n${client.address || "No address provided"}`,
        80
    );
    doc.text(toLines, 120, yPosition + 5);
    yPosition += 30;

    // Add items table
    const items = [];
    const rows = itemsBody.querySelectorAll("tr");

    rows.forEach((row) => {
        const desc = row.querySelector(".item-desc").value;
        const qty = row.querySelector(".item-qty").value;
        const price = parseFloat(row.querySelector(".item-price").value).toFixed(2);
        const amount = (parseFloat(qty) * parseFloat(price)).toFixed(2);

        if (desc) {
            items.push([desc, qty, `${symbol}${price}`, `${symbol}${amount}`]);
        }
    });

    doc.autoTable({
        startY: yPosition,
        head: [["Description", "Qty", "Unit Price", "Amount"]],
        body: items,
        theme: "grid",
        styles: {
            fontSize: 10,
            font: "Times",
        },
        headStyles: {
            fillColor: [44, 62, 80],
            fontStyle: "bold",
        },
    });

    // Add total
    const finalY = doc.lastAutoTable.finalY + 15;
    doc.setFontSize(12);
    doc.text(`Total: ${symbol}${totalAmount.textContent}`, 170, finalY, { align: "right" });

    // Add payment method and notes
    doc.text(`Payment Method: ${document.getElementById("payment-method").value}`, 20, finalY + 10);
    doc.text(`Reference: ${document.getElementById("reference-number").value || "N/A"}`, 20, finalY + 15);
    doc.text(`Author: ${author ? author.name : "Unknown"}`, 20, finalY + 20);

    // Add signature if available
    if (author) {
        try {
            const signatureResponse = await fetch(`images/signatures/${encodeURIComponent(author.name)}.jpg`);
            if (signatureResponse.ok) {
                const signatureBlob = await signatureResponse.blob();
                const signatureUrl = URL.createObjectURL(signatureBlob);
                doc.addImage(signatureUrl, "JPG", 20, finalY + 30, 40, 20);
                doc.text("Authorized Signature:", 20, finalY + 55);
            }
        } catch (e) {
            console.log("Signature not found");
        }
    }

    const notes = document.getElementById("notes").value;
    if (notes) {
        const notesY = finalY + (author ? 60 : 40);
        doc.text("Notes:", 20, notesY);
        const noteLines = doc.splitTextToSize(notes, 170);
        doc.text(noteLines, 20, notesY + 5);
    }

    // Save the PDF
    doc.save(`${receiptNumber.value}_${client.name.replace(/\s+/g, "_")}.pdf`);
}

async function saveReceipt() {
    const clientId = clientSelect.value;
    const client = clients.find((c) => c.id == clientId);
    const authorId = receiptAuthor.value;
    const author = users.find((u) => u.id == authorId);

    if (!client) {
        alert("Please select a client");
        return;
    }

    // Validate items
    const rows = itemsBody.querySelectorAll("tr");
    let hasValidItems = false;
    rows.forEach((row) => {
        const desc = row.querySelector(".item-desc").value;
        if (desc && desc.trim() !== "") {
            hasValidItems = true;
        }
    });

    if (!hasValidItems) {
        alert("Please add at least one item with description");
        return;
    }

    try {
        // Collect receipt data
        const receiptData = {
            receipt_number: receiptNumber.value,
            date: receiptDate.value,
            client_id: clientId,
            currency: currencySelect.value,
            payment_method: document.getElementById("payment-method").value,
            reference: document.getElementById("reference-number").value,
            author_id: authorId,
            notes: document.getElementById("notes").value,
            total: parseFloat(totalAmount.textContent),
        };

        // Insert receipt
        const { data: receipt, error: receiptError } = await supabase
            .from("receipts")
            .insert([receiptData])
            .select();

        if (receiptError) throw receiptError;

        const receiptId = receipt[0].id;

        // Collect and insert items
        const receiptItems = [];
        rows.forEach((row) => {
            const desc = row.querySelector(".item-desc").value;
            const qty = parseFloat(row.querySelector(".item-qty").value) || 0;
            const price = parseFloat(row.querySelector(".item-price").value) || 0;

            if (desc && desc.trim() !== "") {
                receiptItems.push({
                    receipt_id: receiptId,
                    description: desc,
                    quantity: qty,
                    unit_price: price,
                    amount: qty * price,
                });
            }
        });

        if (receiptItems.length > 0) {
            const { error: itemsError } = await supabase
                .from("receipt_items")
                .insert(receiptItems);

            if (itemsError) throw itemsError;
        }

        // Generate new receipt number for next receipt
        await generateReceiptNumber();

        // Reset form
        resetReceiptForm();

        // Update dashboard and history
        await updateDashboard();
        await loadReceiptHistory();

        alert("Receipt saved successfully!");
    } catch (error) {
        console.error("Error saving receipt:", error);
        alert("Error saving receipt: " + error.message);
    }
}

function resetReceiptForm() {
    generateReceiptNumber();
    receiptDate.valueAsDate = new Date();
    currencySelect.value = settings.defaultCurrency || "USD";
    updateCurrencyDisplay();
    itemsBody.innerHTML = `
    <tr>
      <td><input type="text" class="item-desc" placeholder="Item description"></td>
      <td><input type="number" class="item-qty" value="1" min="1"></td>
      <td><input type="number" class="item-price" value="0.00" step="0.01" min="0"></td>
      <td class="item-amount">0.00</td>
      <td><button type="button" class="btn-danger remove-item">Remove</button></td>
    </tr>
  `;
    document.getElementById("payment-method").value = "Cash";
    document.getElementById("reference-number").value = "";
    document.getElementById("notes").value = "";
    totalAmount.textContent = "0.00";
    document.getElementById("receipt-preview").style.display = "none";

    // Re-add event listener to the remove button
    itemsBody.querySelector(".remove-item").addEventListener("click", function () {
        this.closest("tr").remove();
        calculateTotal();
    });
}

// [Rest of the functions remain the same but with QR code references removed]
// History, bulk operations, reports, dashboard functions continue below...
// ... (I'll continue with the remaining functions in the next message due to length)

// History and bulk operations functions
async function loadReceiptHistory() {
    try {
        // Get filter values
        const clientFilter = document.getElementById("filter-client").value;
        const yearFilter = document.getElementById("filter-year").value;
        const monthFilter = document.getElementById("filter-month").value;
        const authorFilter = document.getElementById("filter-author").value;
        const currencyFilter = document.getElementById("filter-currency").value;
        const searchFilter = document.getElementById("search-receipt").value.toLowerCase();
        const clientNameFilter = document.getElementById("search-client-name").value.toLowerCase();

        // Build base query (no year/month filters)
        let query = supabase
            .from("receipts")
            .select(`
        *,
        clients(name, email, address),

        users(name)
      `)
            .order("date", { ascending: false });

        // Apply simple filters
        if (clientFilter) {
            query = query.eq("client_id", clientFilter);
        }
        if (authorFilter) {
            query = query.eq("author_id", authorFilter);
        }
        if (currencyFilter) {
            query = query.eq("currency", currencyFilter);
        }
        if (searchFilter) {
            query = query.ilike("receipt_number", `%${searchFilter}%`);
        }

        const { data, error } = await query;

        if (error) throw error;

        let filteredReceipts = data || [];

        // Apply year/month filters on CLIENT SIDE (bulletproof)
        if (yearFilter) {
            filteredReceipts = filteredReceipts.filter(receipt => {
                const receiptYear = new Date(receipt.date).getFullYear().toString();
                return receiptYear === yearFilter;
            });
        }

        if (monthFilter && filteredReceipts.length > 0) {
            filteredReceipts = filteredReceipts.filter(receipt => {
                const receiptMonth = (new Date(receipt.date).getMonth() + 1).toString();
                return receiptMonth === monthFilter;
            });
        }

        // Apply client name filter
        if (clientNameFilter) {
            filteredReceipts = filteredReceipts.filter((receipt) =>
                receipt.clients.name.toLowerCase().includes(clientNameFilter)
            );
        }

        receipts = filteredReceipts;

        // Update year dropdown
        const yearSelect = document.getElementById("filter-year");
        if (yearSelect.children.length <= 1) {
            const years = [
                ...new Set(data.map(r => new Date(r.date).getFullYear())),
            ].filter(year => !isNaN(year)).sort((a, b) => b - a);

            years.forEach(year => {
                const option = document.createElement("option");
                option.value = year;
                option.textContent = year;
                yearSelect.appendChild(option);
            });
        }

        // Update history table
        updateHistoryTable(receipts);
    } catch (error) {
        console.error("Error loading receipt history:", error);
        alert("Error loading receipt history: " + error.message);
    }
}

function updateHistoryTable(receiptsData) {
    historyBody.innerHTML = "";

    if (receiptsData.length === 0) {
        historyBody.innerHTML =
            '<tr><td colspan="8" style="text-align: center;">No receipts found</td></tr>';
        return;
    }

    receiptsData.forEach((receipt) => {
        const symbol = currencySymbols[receipt.currency] || "$";
        const row = document.createElement("tr");
        row.innerHTML = `
      <td><input type="checkbox" class="receipt-checkbox" value="${receipt.id}"></td>
      <td>${receipt.receipt_number}</td>
      <td>${receipt.date}</td>
      <td>${receipt.clients.name}</td>
      <td>${symbol}${receipt.total.toFixed(2)}</td>
      <td>${receipt.currency}</td>
      <td>${receipt.users.name}</td>
      <td>
        <button onclick="viewReceipt('${receipt.id}')">View</button>
        <button onclick="downloadReceiptFromHistory('${receipt.id}')">Download</button>
        ${userRole === "admin"
                ? `<button class="btn-danger" onclick="deleteReceipt('${receipt.id}')">Delete</button>`
                : ""
            }
      </td>
    `;
        historyBody.appendChild(row);
    });

    // Add event listeners to checkboxes
    document.querySelectorAll(".receipt-checkbox").forEach((checkbox) => {
        checkbox.addEventListener("change", updateBulkActionsState);
    });
}

function toggleSelectAllReceipts() {
    const checkboxes = document.querySelectorAll(".receipt-checkbox");
    checkboxes.forEach((checkbox) => {
        checkbox.checked = selectAllCheckbox.checked;
    });
    updateBulkActionsState();
}

function updateBulkActionsState() {
    const selectedCount = document.querySelectorAll(".receipt-checkbox:checked").length;
    bulkDownloadBtn.disabled = selectedCount === 0;
    bulkDownloadBtn.textContent = `Download Selected (${selectedCount})`;
}

async function bulkDownloadReceipts() {
    const selectedCheckboxes = document.querySelectorAll(".receipt-checkbox:checked");
    if (selectedCheckboxes.length === 0) {
        alert("Please select receipts to download");
        return;
    }

    const selectedIds = Array.from(selectedCheckboxes).map((cb) => cb.value);
    const selectedReceipts = receipts.filter((r) => selectedIds.includes(r.id));

    if (selectedReceipts.length === 0) {
        alert("No receipts found for download");
        return;
    }

    try {
        // Create ZIP file
        const zip = new JSZip();

        // Create a folder for receipts
        const receiptsFolder = zip.folder("receipts");

        // Generate PDF for each selected receipt
        for (const receipt of selectedReceipts) {
            const pdfBlob = await generatePDFForReceipt(receipt);
            const fileName = `${receipt.receipt_number}_${receipt.clients.name.replace(/\s+/g, "_")}.pdf`;
            receiptsFolder.file(fileName, pdfBlob);
        }

        // Generate the ZIP file
        const zipBlob = await zip.generateAsync({ type: "blob" });

        // Download the ZIP file
        saveAs(zipBlob, `receipts_bulk_${new Date().toISOString().split("T")[0]}.zip`);

        alert(`Successfully downloaded ${selectedReceipts.length} receipts`);
    } catch (error) {
        console.error("Error in bulk download:", error);
        alert("Error downloading receipts: " + error.message);
    }
}

async function generatePDFForReceipt(receipt) {
    return new Promise(async (resolve) => {
        const doc = new jsPDF();

        // Set font to Times New Roman
        doc.setFont("Times");
        doc.setFontSize(12);

        let yPosition = 20;

        // Add logo if exists
        try {
            const logoResponse = await fetch("images/logo.jpg");
            if (logoResponse.ok) {
                const logoBlob = await logoResponse.blob();
                const logoUrl = URL.createObjectURL(logoBlob);
                doc.addImage(logoUrl, "JPG", 80, yPosition, 50, 25);
                yPosition += 35;
            } else {
                yPosition += 10;
            }
        } catch (e) {
            yPosition += 10;
        }

        // Add receipt header
        doc.setFontSize(20);
        doc.text("RECEIPT", 105, yPosition, { align: "center" });
        yPosition += 10;

        doc.setFontSize(12);
        doc.text(`Receipt No: ${receipt.receipt_number}`, 105, yPosition, { align: "center" });
        yPosition += 5;
        doc.text(`Date: ${receipt.date}`, 105, yPosition, { align: "center" });
        yPosition += 15;

        // Add from and to sections
        doc.text("From:", 20, yPosition);
        const fromLines = doc.splitTextToSize(
            `ZEHSSCWU\nPO BOX CY 95, \nCAUSEWAY\nHARARE\nPhone: (0242) 700 902`,
            80
        );
        doc.text(fromLines, 20, yPosition + 5);

        doc.text("To:", 120, yPosition);
        const toLines = doc.splitTextToSize(
            `${receipt.clients.name}\n${receipt.clients.address || "No address provided"}`,
            80
        );
        doc.text(toLines, 120, yPosition + 5);
        yPosition += 30;

        // Get receipt items
        const { data: items, error } = await supabase
            .from("receipt_items")
            .select("*")
            .eq("receipt_id", receipt.id);

        if (items && items.length > 0) {
            const symbol = currencySymbols[receipt.currency] || "$";
            const tableData = items.map((item) => [
                item.description,
                item.quantity.toString(),
                `${symbol}${item.unit_price.toFixed(2)}`,
                `${symbol}${item.amount.toFixed(2)}`,
            ]);

            doc.autoTable({
                startY: yPosition,
                head: [["Description", "Qty", "Unit Price", "Amount"]],
                body: tableData,
                theme: "grid",
                styles: {
                    fontSize: 10,
                    font: "Times",
                },
                headStyles: {
                    fillColor: [44, 62, 80],
                    fontStyle: "bold",
                },
            });

            const finalY = doc.lastAutoTable.finalY + 10;
            doc.setFontSize(12);
            doc.text(`Total: ${symbol}${receipt.total.toFixed(2)}`, 170, finalY, { align: "right" });

            // Add payment method and notes
            doc.text(`Payment Method: ${receipt.payment_method}`, 20, finalY + 10);
            doc.text(`Reference: ${receipt.reference || "N/A"}`, 20, finalY + 15);
            doc.text(`Author: ${receipt.users.name}`, 20, finalY + 20);

            // Add signature if available
            try {
                const signatureResponse = await fetch(`images/signatures/${receipt.users.name}.jpg`);
                if (signatureResponse.ok) {
                    const signatureBlob = await signatureResponse.blob();
                    const signatureUrl = URL.createObjectURL(signatureBlob);
                    doc.addImage(signatureUrl, "JPG", 20, finalY + 30, 40, 20);
                    doc.text("Authorized Signature:", 20, finalY + 55);
                } else {
                    // Fallback: Draw a signature line
                    doc.setLineWidth(0.5);
                    doc.line(20, finalY + 40, 60, finalY + 40);
                    doc.text("Authorized Signature:", 20, finalY + 45);
                }
            } catch (e) {
                console.log("Signature not found, using fallback");
                // Fallback: Draw a signature line
                doc.setLineWidth(0.5);
                doc.line(20, finalY + 40, 60, finalY + 40);
                doc.text("Authorized Signature:", 20, finalY + 45);
            }

            if (receipt.notes) {
                const notesY = finalY + 60;
                doc.text("Notes:", 20, notesY);
                const noteLines = doc.splitTextToSize(receipt.notes, 170);
                doc.text(noteLines, 20, notesY + 5);
            }
        }

        // Get PDF as blob
        const pdfBlob = doc.output("blob");
        resolve(pdfBlob);
    });
}

async function viewReceipt(receiptId) {
    try {
        const { data: receipt, error } = await supabase
            .from("receipts")
            .select(`
        *,
        clients(*),
        receipt_items(*),
        users(name)
      `)
            .eq("id", receiptId)
            .single();

        if (error) throw error;

        // Switch to generate tab and populate form
        document.querySelector('[data-tab="generate"]').click();

        // Populate form with receipt data
        clientSelect.value = receipt.client_id;
        receiptNumber.value = receipt.receipt_number;
        receiptDate.value = receipt.date;
        currencySelect.value = receipt.currency;
        updateCurrencyDisplay();
        document.getElementById("payment-method").value = receipt.payment_method;
        document.getElementById("reference-number").value = receipt.reference || "";
        document.getElementById("receipt-author").value = receipt.author_id;
        document.getElementById("notes").value = receipt.notes || "";

        // Populate items
        itemsBody.innerHTML = "";
        receipt.receipt_items.forEach((item) => {
            const row = document.createElement("tr");
            row.innerHTML = `
        <td><input type="text" class="item-desc" value="${item.description}"></td>
        <td><input type="number" class="item-qty" value="${item.quantity}" min="1"></td>
        <td><input type="number" class="item-price" value="${item.unit_price.toFixed(2)}" step="0.01" min="0"></td>
        <td class="item-amount">${item.amount.toFixed(2)}</td>
        <td><button type="button" class="btn-danger remove-item">Remove</button></td>
      `;
            itemsBody.appendChild(row);

            // Add event listener to the remove button
            row.querySelector(".remove-item").addEventListener("click", function () {
                this.closest("tr").remove();
                calculateTotal();
            });
        });

        // Update total
        totalAmount.textContent = receipt.total.toFixed(2);

        // Show preview
        previewReceipt();
    } catch (error) {
        console.error("Error viewing receipt:", error);
        alert("Error loading receipt: " + error.message);
    }
}

async function downloadReceiptFromHistory(receiptId) {
    try {
        const { data: receipt, error } = await supabase
            .from("receipts")
            .select(`
        *,
        clients(name, address),
        receipt_items(*),
        users(name)
      `)
            .eq("id", receiptId)
            .single();

        if (error) throw error;

        const doc = new jsPDF();

        // Set font to Times New Roman
        doc.setFont("Times");
        doc.setFontSize(12);

        let yPosition = 20;

        // Add logo if exists
        try {
            const logoResponse = await fetch("images/logo.jpg");
            if (logoResponse.ok) {
                const logoBlob = await logoResponse.blob();
                const logoUrl = URL.createObjectURL(logoBlob);
                doc.addImage(logoUrl, "JPG", 80, yPosition, 50, 25);
                yPosition += 35;
            } else {
                yPosition += 10;
            }
        } catch (e) {
            yPosition += 10;
        }

        // Add receipt header
        doc.setFontSize(20);
        doc.text("RECEIPT", 105, yPosition, { align: "center" });
        yPosition += 10;

        doc.setFontSize(12);
        doc.text(`Receipt No: ${receipt.receipt_number}`, 105, yPosition, { align: "center" });
        yPosition += 5;
        doc.text(`Date: ${receipt.date}`, 105, yPosition, { align: "center" });
        yPosition += 15;

        // Add from and to sections
        doc.text("From:", 20, yPosition);
        const fromLines = doc.splitTextToSize(
            `ZEHSSCWU\nPO BOX CY 95, \nCAUSEWAY\nHARARE\nPhone: (0242) 700 902`,
            80
        );
        doc.text(fromLines, 20, yPosition + 5);

        doc.text("To:", 120, yPosition);
        const toLines = doc.splitTextToSize(
            `${receipt.clients.name}\n${receipt.clients.address || "No address provided"}`,
            80
        );
        doc.text(toLines, 120, yPosition + 5);
        yPosition += 30;

        // Add items table
        const symbol = currencySymbols[receipt.currency] || "$";
        const items = receipt.receipt_items.map((item) => [
            item.description,
            item.quantity.toString(),
            `${symbol}${item.unit_price.toFixed(2)}`,
            `${symbol}${item.amount.toFixed(2)}`,
        ]);

        doc.autoTable({
            startY: yPosition,
            head: [["Description", "Qty", "Unit Price", "Amount"]],
            body: items,
            theme: "grid",
            styles: {
                fontSize: 10,
                font: "Times",
            },
            headStyles: {
                fillColor: [44, 62, 80],
                fontStyle: "bold",
            },
        });

        // Add total
        const finalY = doc.lastAutoTable.finalY + 10;
        doc.setFontSize(12);
        doc.text(`Total: ${symbol}${receipt.total.toFixed(2)}`, 170, finalY, { align: "right" });

        // Add payment method and notes
        doc.text(`Payment Method: ${receipt.payment_method}`, 20, finalY + 10);
        doc.text(`Reference: ${receipt.reference || "N/A"}`, 20, finalY + 15);
        doc.text(`Author: ${receipt.users.name}`, 20, finalY + 20);

        // Add signature if available
        try {
            const signatureResponse = await fetch(`images/signatures/${receipt.users.name}.jpg`);
            if (signatureResponse.ok) {
                const signatureBlob = await signatureResponse.blob();
                const signatureUrl = URL.createObjectURL(signatureBlob);
                doc.addImage(signatureUrl, "JPG", 20, finalY + 30, 40, 20);
                doc.text("Authorized Signature:", 20, finalY + 55);
            }
        } catch (e) {
            console.log("Signature not found");
        }

        if (receipt.notes) {
            const notesY = finalY + 60;
            doc.text("Notes:", 20, notesY);
            const noteLines = doc.splitTextToSize(receipt.notes, 170);
            doc.text(noteLines, 20, notesY + 5);
        }

        // Save the PDF
        doc.save(`${receipt.receipt_number}_${receipt.clients.name.replace(/\s+/g, "_")}.pdf`);
    } catch (error) {
        console.error("Error downloading receipt:", error);
        alert("Error downloading receipt: " + error.message);
    }
}

async function deleteReceipt(receiptId) {
    if (confirm("Are you sure you want to delete this receipt? This action cannot be undone.")) {
        try {
            // Delete receipt items first (due to foreign key constraint)
            const { error: itemsError } = await supabase
                .from("receipt_items")
                .delete()
                .eq("receipt_id", receiptId);

            if (itemsError) throw itemsError;

            // Delete receipt
            const { error: receiptError } = await supabase
                .from("receipts")
                .delete()
                .eq("id", receiptId);

            if (receiptError) throw receiptError;

            // Reload data
            await loadReceiptHistory();
            await updateDashboard();

            alert("Receipt deleted successfully!");
        } catch (error) {
            console.error("Error deleting receipt:", error);
            alert("Error deleting receipt: " + error.message);
        }
    }
}

// Financial reporting functions
async function loadReportAuthors() {
    const reportAuthorSelect = document.getElementById("report-author");
    if (reportAuthorSelect.children.length <= 1) {
        users.forEach((user) => {
            const option = document.createElement("option");
            option.value = user.id;
            option.textContent = user.name;
            reportAuthorSelect.appendChild(option);
        });
    }
}

async function generateFinancialReport() {
    try {
        const period = document.getElementById("report-period").value;
        const currency = document.getElementById("report-currency").value;
        const author = document.getElementById("report-author").value;
        let startDate, endDate;

        // Calculate date range based on period
        const now = new Date();
        switch (period) {
            case "today":
                startDate = new Date(now);
                endDate = new Date(now);
                break;
            case "week":
                startDate = new Date(now);
                startDate.setDate(now.getDate() - 7);
                endDate = new Date(now);
                break;
            case "month":
                startDate = new Date(now.getFullYear(), now.getMonth(), 1);
                endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0);
                break;
            case "quarter":
                const quarter = Math.floor(now.getMonth() / 3);
                startDate = new Date(now.getFullYear(), quarter * 3, 1);
                endDate = new Date(now.getFullYear(), (quarter + 1) * 3, 0);
                break;
            case "year":
                startDate = new Date(now.getFullYear(), 0, 1);
                endDate = new Date(now.getFullYear(), 11, 31);
                break;
            case "custom":
                startDate = new Date(document.getElementById("start-date").value);
                endDate = new Date(document.getElementById("end-date").value);
                if (isNaN(startDate) || isNaN(endDate)) {
                    alert("Please select valid start and end dates");
                    return;
                }
                break;
        }

        // Build query with proper date filtering
        let query = supabase
            .from("receipts")
            .select(`
        *,
        clients(name),
        users(name)
      `)
            .gte("date", startDate.toISOString().split("T")[0])
            .lte("date", endDate.toISOString().split("T")[0])
            .order("date", { ascending: false });

        if (currency !== "all") {
            query = query.eq("currency", currency);
        }
        if (author !== "all") {
            query = query.eq("author_id", author);
        }

        const { data, error } = await query;

        if (error) throw error;

        const reportData = data || [];
        displayReportResults(reportData, startDate, endDate);
    } catch (error) {
        console.error("Error generating report:", error);
        alert("Error generating report: " + error.message);
    }
}

function displayReportResults(reportData, startDate, endDate) {
    const resultsBody = document.getElementById("report-results-body");
    const reportSummary = document.getElementById("report-summary");

    resultsBody.innerHTML = "";

    if (reportData.length === 0) {
        reportSummary.innerHTML = "<p>No receipts found for the selected period.</p>";
        document.getElementById("report-results").style.display = "none";
        return;
    }

    // Calculate summary statistics
    const totalUSD = reportData
        .filter((r) => r.currency === "USD")
        .reduce((sum, r) => sum + r.total, 0);
    const totalZWL = reportData
        .filter((r) => r.currency === "ZWL")
        .reduce((sum, r) => sum + r.total, 0);
    const totalReceipts = reportData.length;
    const avgReceipt = (totalUSD + totalZWL) / totalReceipts;

    // Display summary
    reportSummary.innerHTML = `
    <h4>Report Summary (${startDate.toDateString()} to ${endDate.toDateString()})</h4>
    <p><strong>Total Receipts:</strong> ${totalReceipts}</p>
    <p><strong>Total USD:</strong> $${totalUSD.toFixed(2)}</p>
    <p><strong>Total ZWL:</strong> Z$${totalZWL.toFixed(2)}</p>
    <p><strong>Average Receipt Amount:</strong> $${avgReceipt.toFixed(2)}</p>
    <p><strong>Period:</strong> ${startDate.toDateString()} - ${endDate.toDateString()}</p>
  `;

    // Display detailed results
    reportData.forEach((receipt) => {
        const symbol = currencySymbols[receipt.currency] || "$";
        const row = document.createElement("tr");
        row.innerHTML = `
      <td>${receipt.receipt_number}</td>
      <td>${receipt.date}</td>
      <td>${receipt.clients.name}</td>
      <td>${symbol}${receipt.total.toFixed(2)}</td>
      <td>${receipt.currency}</td>
      <td>${receipt.users.name}</td>
      <td>${receipt.payment_method}</td>
    `;
        resultsBody.appendChild(row);
    });

    document.getElementById("report-results").style.display = "block";
}

async function downloadReportPDF() {
    const resultsBody = document.getElementById("report-results-body");
    if (resultsBody.children.length === 0) {
        alert("Please generate a report first");
        return;
    }

    const doc = new jsPDF();

    // Set font to Times New Roman
    doc.setFont("Times");

    // Add logo if exists
    try {
        const logoResponse = await fetch("images/logo.jpg");
        if (logoResponse.ok) {
            const logoBlob = await logoResponse.blob();
            const logoUrl = URL.createObjectURL(logoBlob);
            doc.addImage(logoUrl, "JPG", 80, 15, 50, 25);
        }
    } catch (e) {
        // Continue without logo
    }

    // Add title
    doc.setFontSize(16);
    doc.text("FINANCIAL REPORT", 105, 50, { align: "center" });

    // Add report summary
    const reportSummary = document.getElementById("report-summary").textContent;
    const summaryLines = doc.splitTextToSize(reportSummary, 180);
    doc.setFontSize(10);
    doc.text(summaryLines, 20, 70);

    // Prepare table data
    const tableData = [];
    const rows = resultsBody.querySelectorAll("tr");
    rows.forEach((row) => {
        const cells = row.querySelectorAll("td");
        const rowData = Array.from(cells).map((cell) => cell.textContent);
        tableData.push(rowData);
    });

    // Create table
    doc.autoTable({
        startY: 100,
        head: [
            ["Receipt #", "Date", "Client", "Amount", "Currency", "Author", "Payment Method"],
        ],
        body: tableData,
        theme: "grid",
        styles: {
            fontSize: 8,
            font: "Times",
        },
        headStyles: {
            fillColor: [44, 62, 80],
            fontStyle: "bold",
        },
    });

    // Save the PDF
    const dateStr = new Date().toISOString().split("T")[0];
    doc.save(`Financial_Report_${dateStr}.pdf`);
}

// Dashboard and utility functions
async function updateDashboard() {
    try {
        // Load recent receipts for dashboard
        const { data: recentReceipts, error } = await supabase
            .from("receipts")
            .select(`
        *,
        clients(name),
        users(name)
      `)
            .order("date", { ascending: false })
            .limit(10);

        if (error) throw error;

        // Load clients count
        const { data: clientsData, error: clientsError } = await supabase
            .from("clients")
            .select("id", { count: "exact" });

        if (clientsError) throw clientsError;

        // Load all receipts for statistics
        const { data: allReceipts, error: allReceiptsError } = await supabase
            .from("receipts")
            .select("*");

        if (allReceiptsError) throw allReceiptsError;

        // Update statistics
        updateDashboardStatistics(allReceipts || [], clientsData?.length || 0);
        updateRecentReceipts(recentReceipts || []);
    } catch (error) {
        console.error("Error updating dashboard:", error);
    }
}

function updateDashboardStatistics(allReceipts, clientsCount) {
    // Total receipts
    document.getElementById("stat-total-receipts").textContent = allReceipts.length;

    // This month's receipts
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    const monthReceipts = allReceipts.filter((r) => {
        const receiptDate = new Date(r.date);
        return (
            receiptDate.getMonth() === currentMonth &&
            receiptDate.getFullYear() === currentYear
        );
    });
    document.getElementById("stat-month-receipts").textContent = monthReceipts.length;
    document.getElementById("stat-month-label").textContent = now.toLocaleString("default", { month: "long" });

    // Total revenue
    const totalUSD = allReceipts
        .filter((r) => r.currency === "USD")
        .reduce((sum, receipt) => sum + receipt.total, 0);
    const totalZWL = allReceipts
        .filter((r) => r.currency === "ZWL")
        .reduce((sum, receipt) => sum + receipt.total, 0);
    document.getElementById("stat-total-revenue").textContent = `$${totalUSD.toFixed(2)} / Z$${totalZWL.toFixed(2)}`;

    // Active clients
    document.getElementById("stat-active-clients").textContent = clientsCount;
}

function updateRecentReceipts(recentReceipts) {
    const recentReceiptsBody = document.getElementById("dashboard-recent-receipts");
    recentReceiptsBody.innerHTML = "";

    if (recentReceipts.length === 0) {
        recentReceiptsBody.innerHTML = '<tr><td colspan="6" style="text-align: center;">No recent receipts</td></tr>';
        return;
    }

    recentReceipts.forEach((receipt) => {
        const symbol = currencySymbols[receipt.currency] || "$";
        const row = document.createElement("tr");
        row.innerHTML = `
      <td>${receipt.receipt_number}</td>
      <td>${receipt.date}</td>
      <td>${receipt.clients.name}</td>
      <td>${symbol}${receipt.total.toFixed(2)}</td>
      <td>${receipt.currency}</td>
      <td>${receipt.users.name}</td>
    `;
        recentReceiptsBody.appendChild(row);
    });
}

async function downloadHistoryPDF() {
    try {
        // Get filter values
        const clientFilter = document.getElementById("filter-client").value;
        const yearFilter = document.getElementById("filter-year").value;
        const monthFilter = document.getElementById("filter-month").value;
        const authorFilter = document.getElementById("filter-author").value;
        const currencyFilter = document.getElementById("filter-currency").value;
        const searchFilter = document.getElementById("search-receipt").value.toLowerCase();
        const clientNameFilter = document.getElementById("search-client-name").value.toLowerCase();

        // Build query
        let query = supabase
            .from("receipts")
            .select(`
        *,
        clients(name, email, address),
        users(name)
      `)
            .order("date", { ascending: false });

        // Apply simple filters
        if (clientFilter) query = query.eq("client_id", clientFilter);
        if (authorFilter) query = query.eq("author_id", authorFilter);
        if (currencyFilter) query = query.eq("currency", currencyFilter);
        if (searchFilter) query = query.ilike("receipt_number", `%${searchFilter}%`);

        const { data, error } = await query;
        if (error) throw error;

        let filteredReceipts = data || [];

        // Apply year/month filters on CLIENT SIDE (same as loadReceiptHistory)
        if (yearFilter) {
            filteredReceipts = filteredReceipts.filter(receipt => {
                const receiptYear = new Date(receipt.date).getFullYear().toString();
                return receiptYear === yearFilter;
            });
        }

        if (monthFilter && filteredReceipts.length > 0) {
            filteredReceipts = filteredReceipts.filter(receipt => {
                const receiptMonth = (new Date(receipt.date).getMonth() + 1).toString();
                return receiptMonth === monthFilter;
            });
        }

        // Apply client name filter
        if (clientNameFilter) {
            filteredReceipts = filteredReceipts.filter((receipt) =>
                receipt.clients.name.toLowerCase().includes(clientNameFilter)
            );
        }

        if (filteredReceipts.length === 0) {
            alert("No receipts to download");
            return;
        }

        const doc = new jsPDF();

        // Set font to Times New Roman
        doc.setFont("Times");

        // Add logo if exists
        try {
            const logoResponse = await fetch("images/logo.jpg");
            if (logoResponse.ok) {
                const logoBlob = await logoResponse.blob();
                const logoUrl = URL.createObjectURL(logoBlob);
                doc.addImage(logoUrl, "JPG", 80, 15, 50, 25);
            }
        } catch (e) {
            // Continue without logo
        }

        // Add title
        doc.setFontSize(16);
        doc.text("Receipt History Report", 105, 50, { align: "center" });

        // Add filters info
        doc.setFontSize(10);
        let filterText = "All Receipts";
        if (clientFilter) {
            const client = clients.find((c) => c.id == clientFilter);
            filterText = `Client: ${client ? client.name : clientFilter}`;
        }
        if (yearFilter) filterText += ` | Year: ${yearFilter}`;
        if (monthFilter) {
            const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
            filterText += ` | Month: ${monthNames[parseInt(monthFilter) - 1]}`;
        }
        if (authorFilter) {
            const author = users.find((u) => u.id == authorFilter);
            filterText += ` | Author: ${author ? author.name : authorFilter}`;
        }
        if (currencyFilter) filterText += ` | Currency: ${currencyFilter}`;
        if (searchFilter) filterText += ` | Search: "${searchFilter}"`;
        if (clientNameFilter) filterText += ` | Client Name: "${clientNameFilter}"`;

        doc.text(filterText, 105, 60, { align: "center" });

        // Prepare table data
        const tableData = filteredReceipts.map((receipt) => {
            const symbol = currencySymbols[receipt.currency] || "$";
            return [
                receipt.receipt_number,
                receipt.date,
                receipt.clients.name,
                `${symbol}${receipt.total.toFixed(2)}`,
                receipt.currency,
                receipt.users.name,
            ];
        });

        // Create table
        doc.autoTable({
            startY: 70,
            head: [["Receipt #", "Date", "Client", "Amount", "Currency", "Author"]],
            body: tableData,
            theme: "grid",
            styles: {
                fontSize: 8,
                font: "Times",
            },
            headStyles: {
                fillColor: [44, 62, 80],
                fontStyle: "bold",
            },
        });

        // Add summary
        const finalY = doc.lastAutoTable.finalY + 10;
        const totalUSD = filteredReceipts
            .filter((r) => r.currency === "USD")
            .reduce((sum, r) => sum + r.total, 0);
        const totalZWL = filteredReceipts
            .filter((r) => r.currency === "ZWL")
            .reduce((sum, r) => sum + r.total, 0);

        doc.setFontSize(10);
        doc.text(`Total Receipts: ${filteredReceipts.length}`, 20, finalY);
        doc.text(`Total USD: $${totalUSD.toFixed(2)}`, 20, finalY + 5);
        doc.text(`Total ZWL: Z$${totalZWL.toFixed(2)}`, 20, finalY + 10);

        // Save the PDF
        const dateStr = new Date().toISOString().split("T")[0];
        doc.save(`Receipt_History_${dateStr}.pdf`);
    } catch (error) {
        console.error("Error downloading history PDF:", error);
        alert("Error downloading history: " + error.message);
    }
}

async function exportDataCSV() {
    try {
        // Get filter values
        const clientFilter = document.getElementById("filter-client").value;
        const yearFilter = document.getElementById("filter-year").value;
        const monthFilter = document.getElementById("filter-month").value;
        const authorFilter = document.getElementById("filter-author").value;
        const currencyFilter = document.getElementById("filter-currency").value;
        const searchFilter = document.getElementById("search-receipt").value.toLowerCase();
        const clientNameFilter = document.getElementById("search-client-name").value.toLowerCase();

        // Build query
        let query = supabase
            .from("receipts")
            .select(`
        *,
        clients(name, email, address),
        users(name),
        receipt_items(description, quantity, unit_price, amount)
      `)
            .order("date", { ascending: false });

        // Apply simple filters
        if (clientFilter) query = query.eq("client_id", clientFilter);
        if (authorFilter) query = query.eq("author_id", authorFilter);
        if (currencyFilter) query = query.eq("currency", currencyFilter);
        if (searchFilter) query = query.ilike("receipt_number", `%${searchFilter}%`);

        const { data, error } = await query;
        if (error) throw error;

        let filteredReceipts = data || [];

        // Apply year/month filters on CLIENT SIDE (same as other functions)
        if (yearFilter) {
            filteredReceipts = filteredReceipts.filter(receipt => {
                const receiptYear = new Date(receipt.date).getFullYear().toString();
                return receiptYear === yearFilter;
            });
        }

        if (monthFilter && filteredReceipts.length > 0) {
            filteredReceipts = filteredReceipts.filter(receipt => {
                const receiptMonth = (new Date(receipt.date).getMonth() + 1).toString();
                return receiptMonth === monthFilter;
            });
        }

        // Apply client name filter
        if (clientNameFilter) {
            filteredReceipts = filteredReceipts.filter((receipt) =>
                receipt.clients.name.toLowerCase().includes(clientNameFilter)
            );
        }

        if (filteredReceipts.length === 0) {
            alert("No receipts to export");
            return;
        }

        // Create CSV content
        let csvContent = "Receipt Number,Date,Client,Client Email,Amount,Currency,Payment Method,Author,Reference,Notes,Items\n";

        filteredReceipts.forEach((receipt) => {
            const symbol = currencySymbols[receipt.currency] || "$";
            const items = receipt.receipt_items
                .map(
                    (item) =>
                        `${item.description} (Qty: ${item.quantity} @ ${symbol}${item.unit_price})`
                )
                .join("; ");

            const row = [
                receipt.receipt_number,
                receipt.date,
                `"${receipt.clients.name}"`,
                `"${receipt.clients.email || ""}"`,
                `${symbol}${receipt.total.toFixed(2)}`,
                receipt.currency,
                receipt.payment_method,
                receipt.users.name,
                receipt.reference || "",
                `"${(receipt.notes || "").replace(/"/g, '""')}"`,
                `"${items}"`,
            ];
            csvContent += row.join(",") + "\n";
        });

        // Create and download CSV file
        const blob = new Blob([csvContent], {
            type: "text/csv;charset=utf-8;",
        });
        const link = document.createElement("a");
        const url = URL.createObjectURL(blob);
        link.setAttribute("href", url);
        link.setAttribute(
            "download",
            `receipts_export_${new Date().toISOString().split("T")[0]}.csv`
        );
        link.style.visibility = "hidden";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    } catch (error) {
        console.error("Error exporting data:", error);
        alert("Error exporting data: " + error.message);
    }
}

async function exportAllData() {
    try {
        // Get all data from Supabase
        const [
            { data: receiptsData, error: receiptsError },
            { data: clientsData, error: clientsError },
            { data: usersData, error: usersError },
        ] = await Promise.all([
            supabase.from("receipts").select("*, receipt_items(*)"),
            supabase.from("clients").select("*"),
            supabase.from("users").select("*"),
        ]);

        if (receiptsError) throw receiptsError;
        if (clientsError) throw clientsError;
        if (usersError) throw usersError;

        const data = {
            receipts: receiptsData || [],
            clients: clientsData || [],
            users: usersData || [],
            settings: settings,
            exportDate: new Date().toISOString(),
            exportVersion: "1.0",
        };

        const dataStr = JSON.stringify(data, null, 2);
        const blob = new Blob([dataStr], { type: "application/json" });
        const link = document.createElement("a");
        const url = URL.createObjectURL(blob);
        link.setAttribute("href", url);
        link.setAttribute("download", `receipt_generator_backup_${new Date().toISOString().split("T")[0]}.json`);
        link.style.visibility = "hidden";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    } catch (error) {
        console.error("Error exporting all data:", error);
        alert("Error exporting data: " + error.message);
    }
}

async function importData() {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json";

    input.onchange = async (e) => {
        const file = e.target.files[0];
        const reader = new FileReader();

        reader.onload = async function (event) {
            try {
                const importedData = JSON.parse(event.target.result);

                if (!confirm("This will replace all current data. Are you sure you want to continue?")) {
                    return;
                }

                // Validate imported data structure
                if (!importedData.receipts || !importedData.clients || !importedData.users) {
                    alert("Invalid backup file format");
                    return;
                }

                // Import data to Supabase
                await importDataToSupabase(importedData);

                alert("Data imported successfully! The page will now reload.");
                setTimeout(() => {
                    location.reload();
                }, 1000);
            } catch (error) {
                console.error("Error importing data:", error);
                alert("Error importing data: " + error.message);
            }
        };

        reader.readAsText(file);
    };

    input.click();
}

async function importDataToSupabase(importedData) {
    try {
        // Import clients first (due to foreign key constraints)
        if (importedData.clients.length > 0) {
            const { error: clientsError } = await supabase
                .from("clients")
                .upsert(importedData.clients);
            if (clientsError) throw clientsError;
        }

        // Import users
        if (importedData.users.length > 0) {
            const { error: usersError } = await supabase
                .from("users")
                .upsert(importedData.users);
            if (usersError) throw usersError;
        }

        // Import receipts
        if (importedData.receipts.length > 0) {
            const { error: receiptsError } = await supabase
                .from("receipts")
                .upsert(importedData.receipts.map(({ receipt_items, ...receipt }) => receipt));
            if (receiptsError) throw receiptsError;

            // Import receipt items
            const allReceiptItems = importedData.receipts.flatMap((receipt) =>
                receipt.receipt_items.map((item) => ({ ...item }))
            );

            if (allReceiptItems.length > 0) {
                const { error: itemsError } = await supabase
                    .from("receipt_items")
                    .upsert(allReceiptItems);
                if (itemsError) throw itemsError;
            }
        }
    } catch (error) {
        console.error("Error importing data to Supabase:", error);
        throw error;
    }
}

async function resetData() {
    if (!confirm("WARNING: This will delete ALL data and cannot be undone. Are you absolutely sure?")) {
        return;
    }

    if (!confirm("This is your final warning. All receipts, clients, and users will be permanently deleted. Continue?")) {
        return;
    }

    try {
        // Delete in correct order due to foreign key constraints
        const { error: itemsError } = await supabase
            .from("receipt_items")
            .delete()
            .neq("id", "00000000-0000-0000-0000-000000000000");

        if (itemsError) throw itemsError;

        const { error: receiptsError } = await supabase
            .from("receipts")
            .delete()
            .neq("id", "00000000-0000-0000-0000-000000000000");

        if (receiptsError) throw receiptsError;

        const { error: clientsError } = await supabase
            .from("clients")
            .delete()
            .neq("id", "00000000-0000-0000-0000-000000000000");

        if (clientsError) throw clientsError;

        // Keep current user, delete others
        const { error: usersError } = await supabase
            .from("users")
            .delete()
            .neq("email", currentUser.email);

        if (usersError) throw usersError;

        alert("All data has been reset successfully! The page will now reload.");
        setTimeout(() => {
            location.reload();
        }, 1000);
    } catch (error) {
        console.error("Error resetting data:", error);
        alert("Error resetting data: " + error.message);
    }
}

// Utility function to load report authors
function loadReportAuthors() {
    const reportAuthorSelect = document.getElementById("report-author");
    // Clear existing options except "All Authors"
    while (reportAuthorSelect.children.length > 1) {
        reportAuthorSelect.removeChild(reportAuthorSelect.lastChild);
    }

    // Add users to report author filter
    users.forEach((user) => {
        const option = document.createElement("option");
        option.value = user.id;
        option.textContent = user.name;
        reportAuthorSelect.appendChild(option);
    });
}

// Make functions available globally for onclick handlers
window.deleteUser = deleteUser;
window.deleteClient = deleteClient;
window.viewReceipt = viewReceipt;
window.downloadReceiptFromHistory = downloadReceiptFromHistory;
window.deleteReceipt = deleteReceipt;