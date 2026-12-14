import { compressPDF } from "compress-pdf-lib";

document.addEventListener("DOMContentLoaded", () => {

    // ==================================
    // IMAGE COMPRESSOR
    // ==================================

    const imageInput = document.getElementById("imageInput");
    const targetSizeInput = document.getElementById("targetSize");
    const sizeUnit = document.getElementById("sizeUnit");
    const compressBtn = document.getElementById("compressBtn");
    const downloadBtn = document.getElementById("downloadBtn");
    const status = document.getElementById("status");
    const fileName = document.getElementById("fileName");

    let selectedImage = null;
    let downloadUrl = null;

    imageInput.addEventListener("change", () => {
        const file = imageInput.files && imageInput.files[0];
        selectedImage = null;

        if (downloadUrl) {
            URL.revokeObjectURL(downloadUrl);
            downloadUrl = null;
        }

        downloadBtn.hidden = true;
        status.textContent = "";

        if (!file) {
            fileName.textContent = "No image selected";
            return;
        }

        const validImage = file.type.startsWith("image/") ||
            /\.(jpg|jpeg|png|webp|bmp|gif)$/i.test(file.name);

        if (!validImage) {
            fileName.textContent = "Unsupported image format";
            status.textContent = "Please select a supported image.";
            return;
        }

        selectedImage = file;
        fileName.textContent = file.name;
        status.textContent = "Image selected successfully!";
    });

    function loadImage(file) {
        return new Promise((resolve, reject) => {
            const url = URL.createObjectURL(file);
            const img = new Image();

            img.onload = () => {
                URL.revokeObjectURL(url);
                resolve(img);
            };

            img.onerror = () => {
                URL.revokeObjectURL(url);
                reject(new Error("Image format is not supported."));
            };

            img.src = url;
        });
    }

    function canvasToBlob(canvas, quality) {
        return new Promise((resolve, reject) => {
            canvas.toBlob(blob => {
                if (blob) resolve(blob);
                else reject(new Error("Image compression failed."));
            }, "image/jpeg", quality);
        });
    }

    async function compressImage(file, targetBytes) {
        const img = await loadImage(file);
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");

        if (!ctx) throw new Error("Could not prepare the image.");

        let width = img.width;
        let height = img.height;

        const maxDimension = 3000;
        const scale = Math.min(1, maxDimension / Math.max(width, height));

        width = Math.max(1, Math.round(width * scale));
        height = Math.max(1, Math.round(height * scale));

        let bestBlob = null;
        let bestDifference = Infinity;

        for (let resize = 0; resize < 15; resize++) {
            canvas.width = width;
            canvas.height = height;

            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, width, height);
            ctx.drawImage(img, 0, 0, width, height);

            let low = 0.05;
            let high = 0.98;

            for (let i = 0; i < 14; i++) {
                const quality = (low + high) / 2;
                const blob = await canvasToBlob(canvas, quality);
                const difference = Math.abs(blob.size - targetBytes);

                if (difference < bestDifference) {
                    bestBlob = blob;
                    bestDifference = difference;
                }

                if (blob.size > targetBytes) high = quality;
                else low = quality;
            }

            if (bestBlob && bestBlob.size <= targetBytes) {
                return bestBlob;
            }

            width = Math.max(1, Math.round(width * 0.85));
            height = Math.max(1, Math.round(height * 0.85));
        }

        return bestBlob;
    }

    compressBtn.addEventListener("click", async () => {

        if (!selectedImage) {
            status.textContent = "Please select an image first.";
            return;
        }

        const targetValue = Number(targetSizeInput.value);

        if (!Number.isFinite(targetValue) || targetValue <= 0) {
            status.textContent = "Please enter a valid target size.";
            return;
        }

        const targetBytes = sizeUnit.value === "MB"
            ? targetValue * 1024 * 1024
            : targetValue * 1024;

        compressBtn.disabled = true;
        downloadBtn.hidden = true;
        status.textContent = "Compressing image...";

        try {
            const blob = await compressImage(selectedImage, targetBytes);

            if (!blob) throw new Error("Could not compress this image.");

            if (downloadUrl) URL.revokeObjectURL(downloadUrl);

            downloadUrl = URL.createObjectURL(blob);

            const actualKB = (blob.size / 1024).toFixed(2);

            if (blob.size <= targetBytes) {
                status.textContent = `Success! Compressed size: ${actualKB} KB`;
            } else {
                status.textContent = `Target could not be reached. Smallest result: ${actualKB} KB`;
            }

            downloadBtn.hidden = false;

            downloadBtn.onclick = () => {
                const link = document.createElement("a");
                link.href = downloadUrl;
                link.download = "compressed-image.jpg";
                link.click();
            };

        } catch (error) {
            status.textContent = error.message || "Something went wrong.";
        } finally {
            compressBtn.disabled = false;
        }
    });


    // ==================================
    // THREE DOT MENU
    // ==================================

    const menuBtn = document.getElementById("menuBtn");
    const dropdownMenu = document.getElementById("dropdownMenu");

    const imagePage = document.getElementById("imagePage");
    const pdfPage = document.getElementById("pdfPage");
    const convertPage = document.getElementById("convertPage");

    menuBtn.addEventListener("click", event => {
        event.stopPropagation();
        dropdownMenu.hidden = !dropdownMenu.hidden;
    });

    document.addEventListener("click", event => {
        if (!event.target.closest(".menu-container")) {
            dropdownMenu.hidden = true;
        }
    });

    document.querySelectorAll(".menu-item").forEach(item => {
        item.addEventListener("click", () => {

            const page = item.dataset.page;

            imagePage.hidden = page !== "image";
            pdfPage.hidden = page !== "pdf";
            convertPage.hidden = page !== "convert";

            dropdownMenu.hidden = true;
        });
    });


    // ==================================
    // PDF COMPRESSOR
    // ==================================

    const pdfInput = document.getElementById("pdfInput");
    const pdfFileName = document.getElementById("pdfFileName");
    const pdfMain = pdfPage.querySelector("main");
    const pdfUploadBox = pdfPage.querySelector(".upload-box");

    const pdfCompressBtn = document.createElement("button");
    pdfCompressBtn.type = "button";
    pdfCompressBtn.textContent = "Compress PDF";
    pdfCompressBtn.className = "upload-btn";
    pdfCompressBtn.style.display = "block";
    pdfCompressBtn.style.margin = "18px auto 0";
    pdfCompressBtn.style.border = "none";

    const pdfCompressStatus = document.createElement("p");
    pdfCompressStatus.style.marginTop = "15px";
    pdfCompressStatus.style.fontSize = "13px";
    pdfCompressStatus.style.textAlign = "center";

    const pdfResultDownload = document.createElement("a");
    pdfResultDownload.textContent = "Download PDF";
    pdfResultDownload.className = "download-btn";
    pdfResultDownload.hidden = true;

    let compressedPdfUrl = null;

    pdfUploadBox.appendChild(pdfCompressBtn);
    pdfMain.appendChild(pdfCompressStatus);
    pdfMain.appendChild(pdfResultDownload);

    pdfInput.addEventListener("change", () => {

        const file = pdfInput.files && pdfInput.files[0];

        pdfFileName.textContent = file
            ? file.name
            : "No PDF selected";

        pdfCompressStatus.textContent = "";
        pdfResultDownload.hidden = true;

        if (compressedPdfUrl) {
            URL.revokeObjectURL(compressedPdfUrl);
            compressedPdfUrl = null;
        }
    });

    pdfCompressBtn.addEventListener("click", async () => {

        const file = pdfInput.files && pdfInput.files[0];

        if (!file) {
            pdfCompressStatus.textContent = "Please select a PDF first.";
            return;
        }

        if (
            file.type !== "application/pdf" &&
            !file.name.toLowerCase().endsWith(".pdf")
        ) {
            pdfCompressStatus.textContent = "Please select a valid PDF file.";
            return;
        }

        pdfCompressBtn.disabled = true;
        pdfCompressBtn.textContent = "Compressing...";
        pdfResultDownload.hidden = true;
        pdfCompressStatus.textContent = "Preparing PDF compression...";

        try {

            const result = await compressPDF(file, {
                quality: 75,
                scale: 0.9,
                onlyIfSmaller: true
            });

            const compressedFile = result.file;

            const pdfBlob = compressedFile instanceof Blob
                ? compressedFile
                : new Blob([compressedFile], {
                    type: "application/pdf"
                });

            if (compressedPdfUrl) {
                URL.revokeObjectURL(compressedPdfUrl);
            }

            compressedPdfUrl = URL.createObjectURL(pdfBlob);

            pdfResultDownload.href = compressedPdfUrl;
            pdfResultDownload.download = "PixelShrink_Compressed.pdf";
            pdfResultDownload.hidden = false;

            const originalKB = (file.size / 1024).toFixed(2);
            const resultKB = (pdfBlob.size / 1024).toFixed(2);

            if (pdfBlob.size < file.size) {

                const savedKB = ((file.size - pdfBlob.size) / 1024).toFixed(2);
                const reduction = ((file.size - pdfBlob.size) / file.size * 100).toFixed(1);

                pdfCompressStatus.textContent =
                    `Done! Original: ${originalKB} KB | New: ${resultKB} KB | Saved: ${savedKB} KB (${reduction}%)`;

            } else {

                pdfCompressStatus.textContent =
                    `PDF processed. Original: ${originalKB} KB | New: ${resultKB} KB. Further compression was not possible.`;
            }

        } catch (error) {

            console.error("PDF compression error:", error);
            pdfCompressStatus.textContent =
                "Could not compress this PDF. Please try another file.";

        } finally {

            pdfCompressBtn.disabled = false;
            pdfCompressBtn.textContent = "Compress PDF";

        }
    });


    // ==================================
    // IMAGE TO PDF CONVERTER
    // ==================================

    const convertInput = document.getElementById("convertInput");
    const convertFileName = document.getElementById("convertFileName");

    const convertBox = convertPage.querySelector(".upload-box");

    const convertBtn = document.createElement("button");
    convertBtn.type = "button";
    convertBtn.textContent = "Convert to PDF";
    convertBtn.className = "upload-btn";
    convertBtn.style.display = "block";
    convertBtn.style.margin = "18px auto 0";
    convertBtn.style.border = "none";

    const pdfDownloadBtn = document.createElement("a");
    pdfDownloadBtn.textContent = "Download PDF";
    pdfDownloadBtn.className = "download-btn";
    pdfDownloadBtn.hidden = true;

    const convertStatus = document.createElement("p");
    convertStatus.style.marginTop = "15px";
    convertStatus.style.fontSize = "13px";
    convertStatus.style.textAlign = "center";

    convertBox.appendChild(convertBtn);
    convertPage.querySelector("main").appendChild(convertStatus);
    convertPage.querySelector("main").appendChild(pdfDownloadBtn);

    let convertedPdfUrl = null;

    convertInput.addEventListener("change", () => {

        convertFileName.textContent = convertInput.files.length
            ? `${convertInput.files.length} image(s) selected`
            : "No images selected";

        convertStatus.textContent = "";
        pdfDownloadBtn.hidden = true;

        if (convertedPdfUrl) {
            URL.revokeObjectURL(convertedPdfUrl);
            convertedPdfUrl = null;
        }
    });

    convertBtn.addEventListener("click", async () => {

        const files = Array.from(convertInput.files || []);

        if (files.length === 0) {
            convertStatus.textContent = "Please select images first.";
            return;
        }

        if (!window.jspdf) {
            convertStatus.textContent =
                "PDF library could not load. Check your internet connection.";
            return;
        }

        convertBtn.disabled = true;
        convertBtn.textContent = "Creating PDF...";
        pdfDownloadBtn.hidden = true;

        try {

            const { jsPDF } = window.jspdf;

            const pdf = new jsPDF({
                orientation: "portrait",
                unit: "pt",
                format: "a4"
            });

            for (let i = 0; i < files.length; i++) {

                if (!files[i].type.startsWith("image/")) {
                    throw new Error("Please select valid image files.");
                }

                const img = await loadImage(files[i]);

                const pageWidth = pdf.internal.pageSize.getWidth();
                const pageHeight = pdf.internal.pageSize.getHeight();

                const margin = 30;

                const availableWidth = pageWidth - margin * 2;
                const availableHeight = pageHeight - margin * 2;

                const scale = Math.min(
                    availableWidth / img.width,
                    availableHeight / img.height
                );

                const width = img.width * scale;
                const height = img.height * scale;

                const x = (pageWidth - width) / 2;
                const y = (pageHeight - height) / 2;

                const canvas = document.createElement("canvas");
                canvas.width = img.width;
                canvas.height = img.height;

                const ctx = canvas.getContext("2d");

                ctx.fillStyle = "#ffffff";
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                ctx.drawImage(img, 0, 0);

                const imageData = canvas.toDataURL("image/jpeg", 0.90);

                if (i > 0) {
                    pdf.addPage();
                }

                pdf.addImage(
                    imageData,
                    "JPEG",
                    x,
                    y,
                    width,
                    height
                );
            }

            const pdfBlob = pdf.output("blob");

            if (convertedPdfUrl) {
                URL.revokeObjectURL(convertedPdfUrl);
            }

            convertedPdfUrl = URL.createObjectURL(pdfBlob);

            pdfDownloadBtn.href = convertedPdfUrl;
            pdfDownloadBtn.download = "PixelShrink_Images.pdf";
            pdfDownloadBtn.hidden = false;

            convertStatus.textContent =
                "PDF created successfully! Your PDF is ready.";

        } catch (error) {

            convertStatus.textContent =
                error.message || "PDF conversion failed.";

        } finally {

            convertBtn.disabled = false;
            convertBtn.textContent = "Convert to PDF";

        }
    });

});