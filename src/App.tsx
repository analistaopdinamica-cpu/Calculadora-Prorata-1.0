import React, { useState, useMemo } from 'react';
import { Plus, Trash2, FileText, Car, Calculator, Info, CheckCircle2, Camera, EyeOff, Paperclip, FileCheck, HelpCircle, Mail, Download, FileCode, ChevronUp, ChevronDown, AlertTriangle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { PDFDocument } from 'pdf-lib';
import { MaintenanceItem, VehicleData, CalculationResult, Attachment } from './types';

interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: React.ReactNode;
  activeColor?: string;
}

const Toggle = ({ checked, onChange, label, activeColor = 'bg-blue-600' }: ToggleProps) => (
  <button
    type="button"
    onClick={(e) => {
      e.stopPropagation();
      onChange(!checked);
    }}
    className="flex items-center gap-3 group focus:outline-none cursor-pointer"
  >
    <div className={`relative inline-flex h-5 w-10 items-center rounded-full transition-colors duration-200 ease-in-out ${checked ? activeColor : 'bg-gray-300'}`}>
      <span
        className={`${
          checked ? 'translate-x-5' : 'translate-x-1'
        } inline-block h-3.5 w-3.5 transform rounded-full bg-white transition duration-200 ease-in-out shadow-sm`}
      />
    </div>
    {label && <div className="text-sm font-semibold text-gray-700 uppercase tracking-tight">{label}</div>}
  </button>
);

export default function App() {
  const [vehicle, setVehicle] = useState<VehicleData>({
    plate: '',
    currentKM: 0,
    clientName: '',
    idSinistro: '',
    model: '',
    showObservation: false,
    observation: '',
    hideCriteria: true,
  });

  const [budgetFiles, setBudgetFiles] = useState<Attachment[]>([]);
  const [invoiceFiles, setInvoiceFiles] = useState<Attachment[]>([]);

  const [items, setItems] = useState<MaintenanceItem[]>([
    {
      id: crypto.randomUUID(),
      name: '',
      quantity: 1,
      unitValue: 0,
      lastChangeKM: 0,
      expectedKM: 0,
      includeLabor: false,
      laborValue: 0,
      isAvaria: false,
      photos: [],
    },
  ]);

  const [expandedItemId, setExpandedItemId] = useState<string | null>(items[0].id);

  const isAllExpanded = useMemo(() => items.every(item => expandedItemId === item.id), [items, expandedItemId]); // This logic is flawed if only one can be expanded at a time.
  // Wait, the current logic only allows ONE expanded item at a time (expandedItemId is a string or null).
  // If I want to allow multiple expanded items, I should change expandedItemId to a set or array.
  // But the user said "minimizar automaticamente ao clicar fora", which implies a toggle behavior.
  // Let's stick to the current single-expanded model for now, or change it to support multiple if "Expandir todos" is requested.
  // "Botão para recolher ou expandir todos os itens" -> This implies multiple can be open.
  
  const [expandedItemIds, setExpandedItemIds] = useState<Set<string>>(new Set([items[0].id]));

  const toggleItem = (id: string) => {
    setExpandedItemIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const expandAll = () => setExpandedItemIds(new Set(items.map(i => i.id)));
  const collapseAll = () => setExpandedItemIds(new Set());

  // Click outside to minimize
  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.maintenance-item-card') && !target.closest('.add-item-button') && !target.closest('.toggle-all-button')) {
        collapseAll();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [items]);

  const addItem = () => {
    const newId = crypto.randomUUID();
    setItems([
      ...items,
      {
        id: newId,
        name: '',
        quantity: 1,
        unitValue: 0,
        lastChangeKM: 0,
        expectedKM: 0,
        includeLabor: false,
        laborValue: 0,
        isAvaria: false,
        photos: [],
      },
    ]);
    setExpandedItemIds(new Set([newId]));
  };

  const removeItem = (id: string) => {
    if (items.length > 1) {
      setItems(items.filter((item) => item.id !== id));
    }
  };

  const updateItem = (id: string, field: keyof MaintenanceItem, value: any) => {
    setItems(
      items.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  };

  const handleGlobalFileUpload = (files: FileList | null, type: 'budget' | 'invoice') => {
    if (!files) return;
    
    Array.from(files).forEach(file => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const data = e.target?.result as string;
        const newAttachment: Attachment = {
          name: file.name,
          type: file.type,
          data: data
        };
        if (type === 'budget') {
          setBudgetFiles(prev => [...prev, newAttachment]);
        } else {
          setInvoiceFiles(prev => [...prev, newAttachment]);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const removeAttachment = (index: number, type: 'budget' | 'invoice') => {
    if (type === 'budget') {
      setBudgetFiles(prev => prev.filter((_, i) => i !== index));
    } else {
      setInvoiceFiles(prev => prev.filter((_, i) => i !== index));
    }
  };

  const roundTo2 = (num: number) => {
    return Math.round((num + Number.EPSILON) * 100) / 100;
  };

  const formatMoney = (val: number) => {
    return val.toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    });
  };

  const formatKM = (val: number) => {
    return new Intl.NumberFormat('pt-BR').format(val);
  };

  const formatPlate = (val: string) => {
    const cleaned = val.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    if (cleaned.length <= 3) return cleaned;
    return `${cleaned.slice(0, 3)}-${cleaned.slice(3, 7)}`;
  };

  const calculateItem = (item: MaintenanceItem): CalculationResult => {
    const partsCost = roundTo2(item.quantity * item.unitValue);
    const laborCost = item.includeLabor ? roundTo2(item.laborValue) : 0;
    const totalCost = roundTo2(partsCost + laborCost);
    
    // Rule: Avaria or Plan = 0 means 100% to Locatário (lesseeShare)
    if (item.isAvaria || item.expectedKM === 0) {
      return {
        totalCost,
        usageProportion: 1,
        lesseeShare: totalCost,
        rentalShare: 0,
      };
    }

    const lastChangeKM = item.lastChangeKM || 0;
    const kmRodado = vehicle.currentKM - lastChangeKM;
    
    // Rule: If KM rodado >= Plan, 100% to Locadora (rentalShare)
    if (kmRodado >= item.expectedKM) {
      return {
        totalCost,
        usageProportion: 1,
        lesseeShare: 0,
        rentalShare: totalCost,
      };
    }

    // Rule: Pro rata division
    // Locatário (lesseeShare) = percentual utilizado
    // Locadora (rentalShare) = 1 - percentual utilizado
    const usageProportion = Math.max(0, kmRodado / item.expectedKM);

    return {
      totalCost,
      usageProportion,
      lesseeShare: roundTo2(totalCost * (1 - usageProportion)),
      rentalShare: roundTo2(totalCost * usageProportion),
    };
  };

  const totals = useMemo(() => {
    return items.reduce(
      (acc, item) => {
        const res = calculateItem(item);
        return {
          total: roundTo2(acc.total + res.totalCost),
          lessee: roundTo2(acc.lessee + res.lesseeShare),
          rental: roundTo2(acc.rental + res.rentalShare),
        };
      },
      { total: 0, lessee: 0, rental: 0 }
    );
  }, [items, vehicle.currentKM]);

  const isAllAvaria = useMemo(() => items.length > 0 && items.every(item => item.isAvaria), [items]);

  const isFormComplete = useMemo(() => {
    const hasItems = items.length > 0 && items.every(i => i.name.trim() !== '' && i.unitValue > 0);
    const hasVehicleInfo = vehicle.plate.trim() !== '' && vehicle.idSinistro.trim() !== '' && vehicle.model.trim() !== '' && vehicle.currentKM > 0;
    return hasItems && hasVehicleInfo;
  }, [items, vehicle]);

  const prepareEmail = () => {
    const motivo = isAllAvaria ? 'reembolso de despesas' : 'reembolso proporcional';
    const cleanPlate = vehicle.plate.replace('-', '');
    const subject = `COMUNICADO DE SOLICITAÇÃO DE REEMBOLSO EM FUNÇÃO DE AVARIA OU DESGASTE PREMATURO – PLACA: ${cleanPlate}`;
    
    const bodyText = `Olá, prezado(a) locatário(a)!

Esperamos que esteja bem.

Comunicamos a emissão de cobrança em função de avaria ou desgaste prematuro para o veículo em questão, conforme demonstrativo/cálculo em anexo e informações abaixo.

Placa: ${cleanPlate}
Modelo: ${vehicle.model}
ID Sinistro: ${vehicle.idSinistro}
Valor do reembolso: ${formatMoney(totals.lessee)}

Motivo do reembolso: ${motivo}, arquivos e evidências estão anexos ao documento.

Observação: ${vehicle.observation || ''}

Orientações:

A solicitação de reembolso e o cálculo seguiram os parâmetros contratuais acordados.

Caso haja discordância do reembolso, a contestação deve ser enviada no prazo de até 48h em resposta a este e-mail.

Em caso de contestação, deve-se demonstrar o ponto de discordância observando os parâmetros contratuais.

Caso não haja contestação no período supracitado, entenderemos que houve concordância com a solicitação de reembolso emitida.

Em caso de dúvida utilize nossos canais de contato:
agendamento – (31) 3025-7914
consultores – (31) 3025-7911 / 7919 / 7920
WhatsApp – (31) 9 8726-5762 (opção 3)`;

    const encodedSubject = encodeURIComponent(subject);
    const encodedBody = bodyText
      .split('\n')
      .map(line => encodeURIComponent(line))
      .join('%0D%0A');

    window.location.href = `mailto:?subject=${encodedSubject}&body=${encodedBody}`;
  };

  const isItemComplete = (item: MaintenanceItem) => {
    const basic = item.name.trim() !== '' && item.quantity > 0 && item.unitValue > 0;
    if (item.isAvaria) return basic;
    return basic && item.expectedKM > 0;
  };

    const generatePDF = async () => {
    const doc = new jsPDF({ orientation: 'landscape' });
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const isAllAvaria = items.length > 0 && items.every(item => item.isAvaria);

    const addHeader = (pdf: jsPDF) => {
      pdf.setFontSize(14);
      pdf.setTextColor(0, 0, 0);
      pdf.setFont('helvetica', 'bold');
      pdf.text('DINÂMICA LOGÍSTICA E SERVICOS LTDA', 20, 15);
      
      pdf.setFontSize(9);
      pdf.setFont('helvetica', 'normal');
      pdf.setTextColor(80, 80, 80);
      pdf.text('CNPJ: 07.550.674/0001-09', 20, 20);
      pdf.text('Av. Francisco Sá, 56 - Prado, Belo Horizonte - MG, 30411-145', 20, 24);

      const reportTitle = isAllAvaria ? 'Demonstrativo de Despesas' : 'Cálculo Pro Rata de Manutenção';
      pdf.setFontSize(18);
      pdf.setTextColor(40, 40, 40);
      pdf.text(reportTitle, pageWidth - 20, 20, { align: 'right' });
      
      pdf.setFontSize(9);
      pdf.setTextColor(100, 100, 100);
      pdf.text(`Gerado em: ${new Date().toLocaleString('pt-BR')}`, pageWidth - 20, 26, { align: 'right' });
      
      pdf.setDrawColor(200, 200, 200);
      pdf.line(20, 30, pageWidth - 20, 30);
    };

    const addFooter = (pdf: jsPDF, pageNum: number, totalPages: number) => {
      pdf.setFontSize(8);
      pdf.setTextColor(150, 150, 150);
      pdf.setFont('helvetica', 'normal');
      pdf.text('© 2026 DINÂMICA LOGÍSTICA E SERVICOS LTDA', 20, pageHeight - 10);
    };

    addHeader(doc);

    // Vehicle Info
    doc.setFontSize(11);
    doc.setTextColor(0, 0, 0);
    doc.setFont('helvetica', 'bold');
    doc.text('Dados do Veículo', 20, 40);
    
    doc.setFont('helvetica', 'normal');
    doc.text(`Cliente: ${vehicle.clientName.toUpperCase()}`, 20, 47);
    doc.text(`Placa: ${formatPlate(vehicle.plate)}`, 120, 47);
    doc.text(`Modelo: ${vehicle.model.toUpperCase()}`, 200, 47);
    doc.text(`KM Atual: ${formatKM(vehicle.currentKM)} km`, 20, 52);
    doc.text(`ID Sinistro: ${vehicle.idSinistro}`, 120, 52);

    // Items Table
    const tableData: any[] = [];
    let rowNumber = 1;
    items.forEach((item) => {
      const res = calculateItem(item);
      const partsCost = roundTo2(item.quantity * item.unitValue);
      const laborCost = item.includeLabor ? roundTo2(item.laborValue) : 0;
      
      const type = item.isAvaria ? "Avaria" : (item.expectedKM === 0 ? "Fora do plano" : "Desgaste prematuro");

      // Add Part Row
      const row = [
        rowNumber++,
        type,
        item.name.toUpperCase(),
        item.quantity,
        formatMoney(item.unitValue),
        formatMoney(partsCost),
      ];

      if (!isAllAvaria) {
        if (item.isAvaria) {
          row.push("-", "-", "-", "-", "-");
        } else {
          row.push(
            `${formatKM(item.lastChangeKM)} km`,
            item.expectedKM === 0 ? "0 km" : `${formatKM(item.expectedKM)} km`,
            `${Math.round(res.usageProportion * 100)}%`,
            formatMoney(res.lesseeShare - (item.includeLabor ? roundTo2(laborCost * (1 - res.usageProportion)) : 0)), // This is a bit complex to split here, let's simplify
            formatMoney(res.rentalShare - (item.includeLabor ? roundTo2(laborCost * res.usageProportion) : 0)),
          );
        }
      }
      tableData.push(row);

      // Add Labor Row if applicable
      if (item.includeLabor && item.laborValue > 0) {
        const laborRow = [
          rowNumber++,
          type,
          `MÃO DE OBRA - TROCA ${item.name.toUpperCase()}`,
          1,
          formatMoney(item.laborValue),
          formatMoney(laborCost),
        ];

        if (!isAllAvaria) {
          if (item.isAvaria) {
            laborRow.push("-", "-", "-", "-", "-");
          } else {
            const laborRentalShare = roundTo2(laborCost * res.usageProportion);
            const laborLesseeShare = roundTo2(laborCost - laborRentalShare);
            laborRow.push(
              "-",
              "-",
              `${(res.usageProportion * 100).toFixed(1)}%`,
              formatMoney(laborLesseeShare),
              formatMoney(laborRentalShare),
            );
          }
        }
        tableData.push(laborRow);
      }
    });

    const headers = isAllAvaria 
      ? [['#', 'Tipo', 'Item / Mão de Obra', 'Qtd', 'Unit.', 'Total']]
      : [['#', 'Tipo', 'Item / Mão de Obra', 'Qtd', 'Unit.', 'Total', 'KM Últ. Troca', 'Plano Manut.', 'Uso %', 'Locatário', 'Locadora']];

    let totalQty = 0;
    let totalUnit = 0;
    items.forEach(item => {
      totalQty += item.quantity;
      totalUnit += item.unitValue;
      if (item.includeLabor && item.laborValue > 0) {
        totalQty += 1;
        totalUnit += item.laborValue;
      }
    });

    const footer = isAllAvaria 
      ? [['', 'TOTAIS', '', totalQty, formatMoney(totalUnit), formatMoney(totals.total)]]
      : [['', 'TOTAIS', '', totalQty, formatMoney(totalUnit), formatMoney(totals.total), '', '', '', formatMoney(totals.lessee), formatMoney(totals.rental)]];

    autoTable(doc, {
      startY: 60,
      head: headers,
      body: tableData,
      foot: footer,
      theme: 'striped',
      headStyles: { fillColor: [40, 40, 40] },
      footStyles: { fillColor: [240, 240, 240], textColor: [0, 0, 0], fontStyle: 'bold' },
      styles: { fontSize: 7, cellPadding: 2 },
      columnStyles: {
        0: { cellWidth: 10 },
        2: { cellWidth: isAllAvaria ? 120 : 50 },
      },
      didDrawPage: (data) => {
        if (data.pageNumber > 1) {
          addHeader(doc);
        }
      }
    });

    let currentY = (doc as any).lastAutoTable.finalY + 10;

    // Financial Summary Block
    const summaryHeight = 25;
    if (currentY + summaryHeight > pageHeight - 30) {
      doc.addPage();
      currentY = 40;
    }

    const blockWidth = (pageWidth - 40) / (isAllAvaria ? 1 : 3);
    
    doc.setFillColor(245, 245, 245);
    doc.roundedRect(20, currentY, blockWidth - 2, summaryHeight, 2, 2, 'F');
    doc.setFontSize(7);
    doc.setTextColor(100, 100, 100);
    doc.text(isAllAvaria ? 'CUSTO TOTAL DE REEMBOLSO' : 'CUSTO TOTAL DA MANUTENÇÃO', 20 + (blockWidth-2)/2, currentY + 8, { align: 'center' });
    doc.setFontSize(18);
    doc.setTextColor(0, 0, 0);
    doc.setFont('helvetica', 'bold');
    doc.text(formatMoney(totals.total), 20 + (blockWidth-2)/2, currentY + 18, { align: 'center' });

    if (!isAllAvaria) {
      doc.setFillColor(240, 253, 244);
      doc.roundedRect(20 + blockWidth, currentY, blockWidth - 2, summaryHeight, 2, 2, 'F');
      doc.setFontSize(7);
      doc.setTextColor(22, 101, 52);
      doc.text('TOTAL RESPONSABILIDADE LOCATÁRIO', 20 + blockWidth + (blockWidth-2)/2, currentY + 8, { align: 'center' });
      doc.setFontSize(18);
      doc.text(formatMoney(totals.lessee), 20 + blockWidth + (blockWidth-2)/2, currentY + 18, { align: 'center' });

      doc.setFillColor(240, 247, 255);
      doc.roundedRect(20 + blockWidth * 2, currentY, blockWidth - 2, summaryHeight, 2, 2, 'F');
      doc.setFontSize(7);
      doc.setTextColor(30, 58, 138);
      doc.text('TOTAL RESPONSABILIDADE LOCADORA', 20 + blockWidth * 2 + (blockWidth-2)/2, currentY + 8, { align: 'center' });
      doc.setFontSize(18);
      doc.text(formatMoney(totals.rental), 20 + blockWidth * 2 + (blockWidth-2)/2, currentY + 18, { align: 'center' });
    }

    currentY += summaryHeight + 10;

    if (vehicle.showObservation && vehicle.observation) {
      const obsText = vehicle.observation.toUpperCase();
      const obsLines = doc.splitTextToSize(obsText, pageWidth - 50);
      const obsHeight = (obsLines.length * 5) + 12;
      
      if (currentY + obsHeight > pageHeight - 30) {
        doc.addPage();
        currentY = 40;
      }

      doc.setFillColor(240, 247, 255);
      doc.setDrawColor(191, 219, 254);
      doc.roundedRect(20, currentY, pageWidth - 40, obsHeight, 2, 2, 'FD');
      doc.setFontSize(9);
      doc.setTextColor(30, 58, 138);
      doc.setFont('helvetica', 'bold');
      doc.text('OBSERVAÇÕES DO CONSULTOR:', 25, currentY + 7);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(60, 60, 60);
      doc.text(obsLines, 25, currentY + 13);
      currentY += obsHeight + 5;
    }

    const addImagesToPDF = (images: string[], title: string, itemNames?: string[]) => {
      if (images.length === 0) return;
      doc.addPage();
      addHeader(doc);
      doc.setFontSize(16);
      doc.setTextColor(30, 58, 138);
      doc.setFont('helvetica', 'bold');
      doc.text(title, pageWidth / 2, 45, { align: 'center' });

      let currentPhotoCount = 0;
      const marginX = 15;
      const photoSlotWidth = (pageWidth - (marginX * 2)) / 3;
      const maxPhotoWidth = photoSlotWidth - 10;
      const maxPhotoHeight = 110;
      const startY = 60;
      let currentY = startY;

      images.forEach((photo, idx) => {
        if (currentPhotoCount > 0 && currentPhotoCount % 3 === 0) {
          doc.addPage();
          addHeader(doc);
          currentY = startY;
          currentPhotoCount = 0;
          doc.setFontSize(16);
          doc.setTextColor(30, 58, 138);
          doc.setFont('helvetica', 'bold');
          doc.text(`${title} (CONT.)`, pageWidth / 2, 45, { align: 'center' });
        }
        
        const col = currentPhotoCount % 3;
        const slotCenterX = marginX + (col * photoSlotWidth) + (photoSlotWidth / 2);
        
        try {
          const props = doc.getImageProperties(photo);
          const ratio = props.width / props.height;
          let displayWidth = maxPhotoWidth;
          let displayHeight = maxPhotoWidth / ratio;
          if (displayHeight > maxPhotoHeight) {
            displayHeight = maxPhotoHeight;
            displayWidth = maxPhotoHeight * ratio;
          }
          const imgX = slotCenterX - (displayWidth / 2);
          const imgY = currentY;
          doc.setDrawColor(200, 200, 200);
          doc.setLineWidth(0.2);
          const framePadding = 2;
          doc.roundedRect(imgX - framePadding, imgY - framePadding, displayWidth + (framePadding * 2), displayHeight + (framePadding * 2), 1, 1, 'D');
          doc.addImage(photo, 'JPEG', imgX, imgY, displayWidth, displayHeight);
          if (itemNames && itemNames[idx]) {
            doc.setFontSize(8);
            doc.setTextColor(60, 60, 60);
            doc.setFont('helvetica', 'bold');
            const captionLines = doc.splitTextToSize(itemNames[idx].toUpperCase(), maxPhotoWidth);
            doc.text(captionLines, slotCenterX, imgY + displayHeight + 8, { align: 'center' });
          }
          currentPhotoCount++;
        } catch (e) {
          console.error("Error adding image to PDF", e);
        }
      });
    };

    const itemPhotos: string[] = [];
    const itemCaptions: string[] = [];
    items.forEach(item => {
      item.photos.forEach((photo, idx) => {
        itemPhotos.push(photo);
        itemCaptions.push(`Foto ${idx + 1} - ${item.name}`);
      });
    });
    addImagesToPDF(itemPhotos, 'REGISTRO FOTOGRÁFICO DOS ITENS', itemCaptions);
    addImagesToPDF(budgetFiles.filter(f => f.type.startsWith('image/')).map(f => f.data), 'ANEXOS: ORÇAMENTO');
    addImagesToPDF(invoiceFiles.filter(f => f.type.startsWith('image/')).map(f => f.data), 'ANEXOS: NOTA FISCAL');

    // Calculate total pages including attachments and criteria
    const getPdfAttachmentPageCount = async (attachments: Attachment[]) => {
      let count = 0;
      const pdfAttachments = attachments.filter(f => f.type === 'application/pdf');
      for (const att of pdfAttachments) {
        try {
          const base64Data = att.data.split(',')[1];
          const attPdfBytes = Uint8Array.from(atob(base64Data), c => c.charCodeAt(0));
          const attPdfDoc = await PDFDocument.load(attPdfBytes);
          count += attPdfDoc.getPageCount();
        } catch (e) {
          console.error(`Error counting pages: ${att.name}`, e);
        }
      }
      return count;
    };

    const showCriteria = !vehicle.hideCriteria && !isAllAvaria;
    const jsPdfPages = doc.getNumberOfPages();

    // Add footers to all pages in the main doc
    for (let i = 1; i <= jsPdfPages; i++) {
      doc.setPage(i);
      addFooter(doc, i, jsPdfPages);
    }

    const pdfBytes = doc.output('arraybuffer');
    const mainPdfDoc = await PDFDocument.load(pdfBytes);
    const addPDFAttachments = async (attachments: Attachment[]) => {
      const pdfAttachments = attachments.filter(f => f.type === 'application/pdf');
      for (const att of pdfAttachments) {
        try {
          const base64Data = att.data.split(',')[1];
          const attPdfBytes = Uint8Array.from(atob(base64Data), c => c.charCodeAt(0));
          const attPdfDoc = await PDFDocument.load(attPdfBytes);
          const copiedPages = await mainPdfDoc.copyPages(attPdfDoc, attPdfDoc.getPageIndices());
          copiedPages.forEach(page => mainPdfDoc.addPage(page));
        } catch (e) {
          console.error(`Error adding PDF attachment: ${att.name}`, e);
        }
      }
    };
    await addPDFAttachments(budgetFiles);
    await addPDFAttachments(invoiceFiles);

    // Add Criteria page as the absolute last page
    if (showCriteria) {
      const criteriaDoc = new jsPDF({ orientation: 'landscape' });
      addHeader(criteriaDoc);
      
      const margin = 20;
      const contentWidth = pageWidth - (margin * 2);
      let criteriaY = 40;
      
      criteriaDoc.setFillColor(30, 58, 138);
      criteriaDoc.rect(margin, criteriaY, contentWidth, 12, 'F');
      criteriaDoc.setFontSize(14);
      criteriaDoc.setTextColor(255, 255, 255);
      criteriaDoc.setFont('helvetica', 'bold');
      criteriaDoc.text('CRITÉRIOS PARA APURAÇÃO DE CUSTOS E CÁLCULO PRO RATA', pageWidth / 2, criteriaY + 8, { align: 'center' });
      criteriaY += 18;
      
      criteriaDoc.setFontSize(9);
      criteriaDoc.setTextColor(40, 40, 40);
      criteriaDoc.setFont('helvetica', 'normal');
      const introText = "Este documento apresenta a memória de cálculo proporcional (pro rata) referente aos itens de manutenção substituídos no veículo em questão. O cálculo considera a quilometragem atual do veículo, a quilometragem da última substituição do componente e a vida útil prevista no plano de manutenção estabelecido contratualmente.\n\nA tabela pró rata busca demonstrar de forma detalhada a proporção de utilização de cada item até o momento da substituição, permitindo a apuração da divisão de responsabilidade entre locatário e locadora.";
      const introLines = criteriaDoc.splitTextToSize(introText, contentWidth);
      criteriaDoc.text(introLines, margin, criteriaY);
      criteriaY += (introLines.length * 4.5) + 8;

      const sections = [
        { title: "Desgaste Prematuro", content: "Caracteriza-se quando um componente precisa ser substituído antes de atingir a quilometragem de vida útil prevista no plano de manutenção contratual. Nesses casos, é realizado o cálculo proporcional (pro rata), considerando a quilometragem efetivamente utilizada em relação à quilometragem total prevista para o item. O valor resultante é então rateado entre locatário e locadora, conforme a proporção de utilização." },
        { title: "Fora do Plano de Manutenção", content: "Refere-se a itens ou serviços que não estão contemplados no plano de manutenção previsto em contrato. Quando identificada a necessidade de substituição ou reparo de componentes que não fazem parte do plano contratado, os custos podem ser atribuídos integralmente ao locatário, salvo quando houver disposição contratual específica que determine outro critério de responsabilidade." },
        { title: "Avaria", content: "Caracteriza-se quando a substituição ou reparo de um componente ocorre em decorrência de dano, impacto, mau uso, utilização fora das condições previstas contratualmente ou qualquer situação que não esteja relacionada ao desgaste natural do item. Nesses casos, após análise técnica, os custos decorrentes da avaria podem ser atribuídos ao locatário, conforme previsto nas cláusulas contratuais aplicáveis." }
      ];

      sections.forEach(section => {
        criteriaDoc.setDrawColor(220, 220, 220);
        criteriaDoc.setFillColor(252, 252, 252);
        const sectionLines = criteriaDoc.splitTextToSize(section.content, contentWidth - 10);
        const sectionHeight = (sectionLines.length * 4.5) + 10;
        
        criteriaDoc.roundedRect(margin, criteriaY, contentWidth, sectionHeight, 2, 2, 'FD');
        criteriaDoc.setFontSize(10);
        criteriaDoc.setTextColor(30, 58, 138);
        criteriaDoc.setFont('helvetica', 'bold');
        criteriaDoc.text(section.title, margin + 5, criteriaY + 6);
        criteriaDoc.setFontSize(8.5);
        criteriaDoc.setTextColor(60, 60, 60);
        criteriaDoc.setFont('helvetica', 'normal');
        criteriaDoc.text(sectionLines, margin + 5, criteriaY + 11);
        criteriaY += sectionHeight + 4;
      });

      addFooter(criteriaDoc, 1, 1);
      
      const criteriaPdfBytes = criteriaDoc.output('arraybuffer');
      const criteriaPdfDoc = await PDFDocument.load(criteriaPdfBytes);
      const copiedPages = await mainPdfDoc.copyPages(criteriaPdfDoc, criteriaPdfDoc.getPageIndices());
      copiedPages.forEach(page => mainPdfDoc.addPage(page));
    }

    const finalPdfBytes = await mainPdfDoc.save();
    const prefix = isAllAvaria ? 'REEMBOLSO' : 'PRORATA';
    let filenameParts = [prefix];
    if (items.some(i => i.photos.length > 0)) filenameParts.push('COM_FOTOS');
    if (budgetFiles.length > 0) filenameParts.push('COM_ORCAMENTO');
    if (invoiceFiles.length > 0) filenameParts.push('COM_NF');
    const safePlate = vehicle.plate.replace(/[^A-Z0-9]/gi, '').toUpperCase();
    const safeSinistro = vehicle.idSinistro.replace(/[^A-Z0-9]/gi, '').toUpperCase();
    filenameParts.push(safePlate || 'PLACA');
    filenameParts.push(safeSinistro || 'IDSINISTRO');
    const filename = `${filenameParts.join('_')}.pdf`;
    const blob = new Blob([finalPdfBytes], { type: 'application/pdf' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
  };

  const handleKMChange = (val: string, callback: (n: number) => void) => {
    const numericValue = val.replace(/\D/g, '');
    callback(Number(numericValue));
  };

  const handleIDSinistroChange = (val: string) => {
    const numericValue = val.replace(/\D/g, '').slice(0, 5);
    setVehicle({ ...vehicle, idSinistro: numericValue });
  };

  const handlePhotoUpload = (id: string, files: FileList | null) => {
    if (!files) return;
    const newPhotos: string[] = [];
    Array.from(files).forEach(file => {
      const reader = new FileReader();
      reader.onloadend = () => {
        newPhotos.push(reader.result as string);
        if (newPhotos.length === files.length) {
          setItems(items.map(item => 
            item.id === id ? { ...item, photos: [...item.photos, ...newPhotos] } : item
          ));
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handleCurrencyChange = (val: string, callback: (n: number) => void) => {
    const numericString = val.replace(/\D/g, '');
    const numericValue = parseInt(numericString || '0', 10) / 100;
    callback(numericValue);
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-[#212529] font-sans p-4 md:p-8">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <header className="mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-[#1A1A1A] flex items-center gap-2">
              <Calculator className="w-8 h-8 text-blue-600" />
              Calculadora de Reembolso
            </h1>
            <p className="text-gray-500 mt-1 italic">Divisão proporcional de custos de manutenção</p>
            <a 
              href="https://www.youtube.com/watch?v=jNQXAC9IVRw" 
              target="_blank" 
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 mt-3 px-3 py-1.5 bg-blue-50 text-blue-600 rounded-lg text-xs font-bold hover:bg-blue-100 transition-all border border-blue-100"
            >
              <HelpCircle className="w-4 h-4" />
              VEJA COMO UTILIZAR A FERRAMENTA
            </a>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column: Form */}
          <div className="lg:col-span-2 space-y-6">
            {/* Vehicle Data Card */}
            <section className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
              <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <Car className="w-5 h-5 text-blue-500" />
                Dados do Veículo
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase tracking-wider text-gray-400">Nome do Cliente</label>
                  <input
                    type="text"
                    placeholder=""
                    className="w-full p-3 bg-gray-50 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all uppercase"
                    value={vehicle.clientName}
                    onChange={(e) => setVehicle({ ...vehicle, clientName: e.target.value.toUpperCase() })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase tracking-wider text-gray-400">ID Sinistro</label>
                  <input
                    type="text"
                    placeholder=""
                    maxLength={5}
                    className="w-full p-3 bg-gray-50 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                    value={vehicle.idSinistro}
                    onChange={(e) => handleIDSinistroChange(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase tracking-wider text-gray-400">Modelo do Veículo</label>
                  <input
                    type="text"
                    placeholder=""
                    className="w-full p-3 bg-gray-50 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all uppercase"
                    value={vehicle.model}
                    onChange={(e) => setVehicle({ ...vehicle, model: e.target.value.toUpperCase() })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase tracking-wider text-gray-400">Placa</label>
                  <input
                    type="text"
                    placeholder=""
                    className="w-full p-3 bg-gray-50 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all uppercase"
                    value={vehicle.plate}
                    onChange={(e) => setVehicle({ ...vehicle, plate: formatPlate(e.target.value) })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase tracking-wider text-gray-400">KM Atual</label>
                  <input
                    type="text"
                    placeholder=""
                    className="w-full p-3 bg-gray-50 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                    value={vehicle.currentKM ? formatKM(vehicle.currentKM) : ''}
                    onChange={(e) => handleKMChange(e.target.value, (n) => setVehicle({ ...vehicle, currentKM: n }))}
                  />
                </div>
              </div>

                <div className="flex flex-wrap items-center gap-6 mt-4 pt-4 border-t border-gray-50">
                  <Toggle
                    checked={vehicle.showObservation}
                    onChange={(checked) => setVehicle({ ...vehicle, showObservation: checked })}
                    label="Inserir Observação"
                  />

                  <Toggle
                    checked={vehicle.hideCriteria}
                    onChange={(checked) => setVehicle({ ...vehicle, hideCriteria: checked })}
                    label={
                      <div className="flex items-center gap-1.5">
                        {vehicle.hideCriteria ? <EyeOff className="w-4 h-4 text-blue-500" /> : <Info className="w-4 h-4 text-gray-400" />}
                        <span>OCULTAR PAG. DE CRITÉRIOS</span>
                      </div>
                    }
                  />
                </div>

                <AnimatePresence>
                  {vehicle.showObservation && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="overflow-hidden"
                    >
                      <textarea
                        className="w-full p-3 bg-gray-50 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all uppercase text-sm"
                        placeholder="Escreva aqui as observações do consultor..."
                        rows={3}
                        value={vehicle.observation}
                        onChange={(e) => setVehicle({ ...vehicle, observation: e.target.value.toUpperCase() })}
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </section>

            {/* Maintenance Items Section */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold">Itens de Manutenção</h2>
                <button
                  onClick={() => expandedItemIds.size === items.length ? collapseAll() : expandAll()}
                  className="toggle-all-button flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-500 hover:bg-gray-50 transition-all shadow-sm"
                >
                  {expandedItemIds.size === items.length ? (
                    <>
                      <ChevronUp className="w-4 h-4" />
                      Recolher todos os itens
                    </>
                  ) : (
                    <>
                      <ChevronDown className="w-4 h-4" />
                      Expandir todos os itens
                    </>
                  )}
                </button>
              </div>

              <AnimatePresence mode="popLayout">
                {items.map((item, index) => {
                  const res = calculateItem(item);
                  const isExpanded = expandedItemIds.has(item.id);
                  const isComplete = isItemComplete(item);
                  const kmError = !item.isAvaria && vehicle.currentKM > 0 && item.lastChangeKM > 0 && vehicle.currentKM < item.lastChangeKM;
                  
                  let type = "Desgaste prematuro";
                  if (item.isAvaria) type = "Avaria";
                  else if (item.expectedKM === 0) type = "Fora do plano de manut.";

                  return (
                    <motion.div
                      key={item.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      className={`maintenance-item-card bg-white rounded-2xl shadow-sm border transition-all duration-300 relative group ${
                        isExpanded ? 'p-6' : 'p-4 cursor-pointer hover:border-blue-200'
                      } ${
                        !isComplete ? 'border-amber-200 bg-amber-50/10' : 'border-gray-100'
                      }`}
                      onClick={() => !isExpanded && toggleItem(item.id)}
                    >
                      {!isComplete && (
                        <div className="absolute -top-2 -left-2 bg-amber-500 text-white p-1 rounded-full shadow-lg z-10" title="Item incompleto">
                          <AlertTriangle className="w-3 h-3" />
                        </div>
                      )}

                      {!isExpanded ? (
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                          <div className="flex items-center gap-4">
                            <div className={`px-2 py-1 rounded text-[10px] font-bold uppercase ${item.isAvaria ? 'bg-red-50 text-red-600' : 'bg-blue-50 text-blue-600'}`}>
                              {type}
                            </div>
                            <h3 className="font-bold text-gray-800 uppercase truncate max-w-[200px]">
                              {item.name || 'ITEM SEM NOME'}
                            </h3>
                          </div>
                          <div className="flex items-center gap-6">
                            <div className="text-right">
                              <p className="text-[10px] uppercase font-bold text-gray-400">Total</p>
                              <p className="font-bold text-gray-700">{formatMoney(res.totalCost)}</p>
                            </div>
                            {!isAllAvaria && (
                              <>
                                <div className="text-right">
                                  <p className="text-[10px] uppercase font-bold text-gray-400">Locatário</p>
                                  <p className="font-bold text-green-600">{formatMoney(res.lesseeShare)}</p>
                                </div>
                                <div className="text-right">
                                  <p className="text-[10px] uppercase font-bold text-gray-400">Locadora</p>
                                  <p className="font-bold text-blue-600">{formatMoney(res.rentalShare)}</p>
                                </div>
                              </>
                            )}
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                removeItem(item.id);
                              }}
                              className="p-2 text-gray-300 hover:text-red-500 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              removeItem(item.id);
                            }}
                            className="absolute top-4 right-4 p-2 text-gray-300 hover:text-red-500 transition-colors"
                            title="Remover item"
                          >
                            <Trash2 className="w-5 h-5" />
                          </button>

                          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
                            <div className="md:col-span-2 space-y-1">
                              <div className="flex items-center justify-between">
                                <label className="text-[10px] font-bold uppercase tracking-widest text-gray-400">Nome do Item</label>
                                <button 
                                  onClick={(e) => { e.stopPropagation(); toggleItem(item.id); }}
                                  className="text-gray-400 hover:text-gray-600 md:hidden"
                                >
                                  <ChevronUp className="w-4 h-4" />
                                </button>
                              </div>
                              <input
                                type="text"
                                placeholder="Ex: Pastilha de Freio"
                                className="w-full p-2 border-b border-gray-100 focus:border-blue-500 outline-none transition-all font-medium uppercase"
                                value={item.name}
                                onChange={(e) => updateItem(item.id, 'name', e.target.value.toUpperCase())}
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-[10px] font-bold uppercase tracking-widest text-gray-400">Quantidade</label>
                              <div className="flex gap-2">
                                <select
                                  className="flex-1 p-2 border-b border-gray-100 focus:border-blue-500 outline-none transition-all bg-transparent"
                                  value={[1, 2, 3, 4].includes(item.quantity) ? item.quantity : 'custom'}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    if (val === 'custom') {
                                      updateItem(item.id, 'quantity', 0);
                                    } else {
                                      updateItem(item.id, 'quantity', Number(val));
                                    }
                                  }}
                                >
                                  <option value={1}>1</option>
                                  <option value={2}>2</option>
                                  <option value={3}>3</option>
                                  <option value={4}>4</option>
                                  <option value="custom">Inserir</option>
                                </select>
                                {![1, 2, 3, 4].includes(item.quantity) && (
                                  <input
                                    type="number"
                                    placeholder="Qtd"
                                    className="w-16 p-2 border-b border-gray-100 focus:border-blue-500 outline-none transition-all"
                                    value={item.quantity || ''}
                                    onChange={(e) => updateItem(item.id, 'quantity', Number(e.target.value))}
                                    autoFocus
                                  />
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-4">
                              <Toggle
                                checked={item.isAvaria}
                                onChange={(checked) => updateItem(item.id, 'isAvaria', checked)}
                                label={<span className={`${item.isAvaria ? 'text-blue-600' : 'text-gray-600'} font-bold`}>Avaria</span>}
                              />
                            </div>
                          </div>

                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold uppercase tracking-widest text-gray-400">Valor Unitário</label>
                          <div className="relative">
                            <input
                              type="text"
                              className="w-full p-2 border-b border-gray-100 focus:border-blue-500 outline-none transition-all"
                              value={formatMoney(item.unitValue)}
                              onChange={(e) => handleCurrencyChange(e.target.value, (n) => updateItem(item.id, 'unitValue', n))}
                            />
                          </div>
                        </div>
                        {!item.isAvaria && (
                          <>
                            <div className="space-y-1">
                              <label className="text-[10px] font-bold uppercase tracking-widest text-gray-400">KM Última Troca</label>
                              <input
                                type="text"
                                className={`w-full p-2 border-b outline-none transition-all ${kmError ? 'border-red-500 text-red-600' : 'border-gray-100 focus:border-blue-500'}`}
                                value={item.lastChangeKM ? formatKM(item.lastChangeKM) : ''}
                                onChange={(e) => handleKMChange(e.target.value, (n) => updateItem(item.id, 'lastChangeKM', n))}
                              />
                              {kmError && (
                                <p className="text-[9px] font-bold text-red-500 mt-1 flex items-center gap-1">
                                  <AlertTriangle className="w-2.5 h-2.5" />
                                  A quilometragem atual não pode ser menor que a quilometragem da última troca.
                                </p>
                              )}
                            </div>
                            <div className="space-y-1">
                              <label className="text-[10px] font-bold uppercase tracking-widest text-gray-400">PLANO DE MANUTENÇÃO</label>
                              <input
                                type="text"
                                className="w-full p-2 border-b border-gray-100 focus:border-blue-500 outline-none transition-all"
                                value={item.expectedKM ? formatKM(item.expectedKM) : ''}
                                onChange={(e) => handleKMChange(e.target.value, (n) => updateItem(item.id, 'expectedKM', n))}
                              />
                            </div>
                          </>
                        )}
                        <div className={`flex flex-col justify-end ${item.isAvaria ? 'md:col-span-3' : ''}`}>
                          <div className="flex items-center gap-2">
                            <label className="cursor-pointer bg-blue-50 hover:bg-blue-100 text-blue-600 p-2.5 rounded-lg transition-all relative group/photo" title="Adicionar Fotos">
                              <Camera className="w-5 h-5" />
                              {item.photos.length > 0 && (
                                <span className="absolute -top-2 -right-2 bg-blue-600 text-white text-[10px] font-bold w-5 h-5 rounded-full flex items-center justify-center border-2 border-white">
                                  {item.photos.length}
                                </span>
                              )}
                              <input
                                type="file"
                                multiple
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => handlePhotoUpload(item.id, e.target.files)}
                              />
                            </label>
                            
                            {item.photos.length > 0 && (
                              <button
                                onClick={() => updateItem(item.id, 'photos', [])}
                                className="bg-red-50 hover:bg-red-100 text-red-600 p-2.5 rounded-lg transition-all"
                                title="Remover todas as fotos"
                              >
                                <Trash2 className="w-5 h-5" />
                              </button>
                            )}
                          </div>
                        </div>
                        <div className="flex flex-col justify-end">
                          <div className="text-right">
                            <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400">Total Peça</p>
                            <p className="text-lg font-bold">{formatMoney(item.quantity * item.unitValue)}</p>
                          </div>
                        </div>
                      </div>

                      {/* Labor Section */}
                      <div className="bg-gray-50 p-4 rounded-xl mb-6">
                        <Toggle
                          checked={item.includeLabor}
                          onChange={(checked) => updateItem(item.id, 'includeLabor', checked)}
                          label="Incluir mão de obra para este item"
                        />

                        <AnimatePresence>
                          {item.includeLabor && (
                            <motion.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: 'auto', opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              className="overflow-hidden"
                            >
                              <div className="pt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="space-y-1">
                                  <label className="text-[10px] font-bold uppercase tracking-widest text-gray-400">Valor da Mão de Obra</label>
                                  <div className="relative">
                                    <input
                                      type="text"
                                      className="w-full p-2 border-b border-gray-200 focus:border-blue-500 outline-none transition-all bg-transparent"
                                      value={formatMoney(item.laborValue)}
                                      onChange={(e) => handleCurrencyChange(e.target.value, (n) => updateItem(item.id, 'laborValue', n))}
                                    />
                                  </div>
                                </div>
                                <div className="flex flex-col justify-end text-right">
                                  <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400">Total Item + M.O.</p>
                                  <p className="text-xl font-black text-blue-600">{formatMoney(res.totalCost)}</p>
                                </div>
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>

                      {/* Item Calculation Preview */}
                      {!isAllAvaria && (
                        <div className="mt-2 pt-4 border-t border-dashed border-gray-100 grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
                          <div className="flex items-center gap-2">
                            <div className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center text-blue-600 font-bold text-xs">
                              {(res.usageProportion * 100).toFixed(0)}%
                            </div>
                            <div>
                              <p className="text-[10px] uppercase font-bold text-gray-400">Uso Proporcional</p>
                              <div className="w-24 h-1.5 bg-gray-100 rounded-full overflow-hidden mt-1">
                                <div 
                                  className="h-full bg-blue-500 transition-all duration-500" 
                                  style={{ width: `${res.usageProportion * 100}%` }}
                                />
                              </div>
                            </div>
                          </div>
                          <div className="text-center md:text-left">
                            <p className="text-[10px] uppercase font-bold text-gray-400">Locatário Paga</p>
                            <p className="font-semibold text-green-600">{formatMoney(res.lesseeShare)}</p>
                          </div>
                          <div className="text-center md:text-right">
                            <p className="text-[10px] uppercase font-bold text-gray-400">Locadora Paga</p>
                            <p className="font-semibold text-blue-600">{formatMoney(res.rentalShare)}</p>
                          </div>
                        </div>
                      )}
                      {isAllAvaria && (
                        <div className="mt-2 pt-4 border-t border-dashed border-gray-100 flex justify-between items-center">
                          <p className="text-[10px] uppercase font-bold text-gray-400">Custo Total do Item</p>
                          <p className="font-black text-blue-600">{formatMoney(res.totalCost)}</p>
                        </div>
                      )}
                    </>
                  )}
                </motion.div>
                  );
                })}
              </AnimatePresence>

              <button
                onClick={addItem}
                className="w-full py-4 border-2 border-dashed border-gray-200 rounded-2xl flex items-center justify-center gap-2 text-gray-400 hover:border-blue-300 hover:text-blue-500 hover:bg-blue-50 transition-all group"
              >
                <Plus className="w-5 h-5 group-hover:scale-110 transition-transform" />
                <span className="font-bold uppercase text-xs tracking-widest">Adicionar Novo Item</span>
              </button>
            </section>
          </div>

          {/* Right Column: Summary */}
          <div className="space-y-6">
            <aside className="bg-white p-8 rounded-3xl shadow-xl border border-gray-100">
              <h2 className="text-xl font-bold mb-6 flex items-center gap-2">
                <Calculator className="w-6 h-6 text-blue-600" />
                Resumo Geral
              </h2>
              
              <div className="space-y-6">
                <div>
                  <p className="text-sm font-medium text-gray-500 mb-1">
                    {isAllAvaria ? 'Custo Total de Reembolso' : 'Custo Total da Manutenção'}
                  </p>
                  <p className="text-4xl font-black tracking-tighter">
                    {formatMoney(totals.total)}
                  </p>
                </div>

                {!isAllAvaria && (
                  <>
                    <div className="h-px bg-gray-100" />
                    <div className="space-y-4">
                      <div className="flex justify-between items-center">
                        <div className="flex items-center gap-2">
                          <div className="w-2 h-2 rounded-full bg-green-500" />
                          <span className="text-sm font-medium text-gray-600">Total Locatário</span>
                        </div>
                        <span className="font-bold text-green-600">
                          {formatMoney(totals.lessee)}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <div className="flex items-center gap-2">
                          <div className="w-2 h-2 rounded-full bg-blue-500" />
                          <span className="text-sm font-medium text-gray-600">Total Locadora</span>
                        </div>
                        <span className="font-bold text-blue-600">
                          {formatMoney(totals.rental)}
                        </span>
                      </div>
                    </div>
                  </>
                )}

                <div className="bg-blue-50 p-4 rounded-2xl flex gap-3">
                  <Info className="w-5 h-5 text-blue-600 shrink-0" />
                  <p className="text-xs text-blue-800 leading-relaxed">
                    {isAllAvaria 
                      ? "O relatório será gerado como DEMONSTRATIVO DE DESPESAS, pois todos os itens são classificados como AVARIA."
                      : "O cálculo baseia-se no PLANO DE MANUTENÇÃO previsto em contrato. A locadora paga pelos quilômetros utilizados e o locatário pela vida útil restante."
                    }
                  </p>
                </div>

                <div className="pt-4">
                  <div className="flex items-center gap-2 text-green-600 mb-4">
                    <CheckCircle2 className="w-5 h-5" />
                    <span className="text-sm font-semibold">Cálculo Automático Ativo</span>
                  </div>
                  <div className="space-y-3">
                    <button
                      onClick={generatePDF}
                      className="w-full bg-blue-600 text-white py-4 rounded-2xl font-bold hover:bg-blue-700 transition-all shadow-lg shadow-blue-200 active:scale-[0.98] flex items-center justify-center gap-2"
                    >
                      <FileText className="w-5 h-5" />
                      Gerar Documento PDF
                    </button>

                    {isFormComplete && (
                      <motion.button
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        onClick={prepareEmail}
                        className="w-full bg-green-600 text-white py-4 rounded-2xl font-bold hover:bg-green-700 transition-all shadow-lg shadow-green-200 active:scale-[0.98] flex items-center justify-center gap-2"
                      >
                        <Mail className="w-5 h-5" />
                        Gerar Modelo de E-mail
                      </motion.button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3 mt-8 pt-8 border-t border-gray-100">
                    <div className="space-y-2">
                      <label className="flex flex-col items-center justify-center w-full h-20 border-2 border-dashed border-gray-200 rounded-xl cursor-pointer hover:bg-gray-50 transition-all group">
                        <div className="flex flex-col items-center justify-center">
                          <Paperclip className="w-4 h-4 text-gray-400 group-hover:text-blue-500 mb-1" />
                          <p className="text-[10px] font-bold uppercase text-gray-400 group-hover:text-blue-500">Orçamento</p>
                        </div>
                        <input 
                          type="file" 
                          className="hidden" 
                          multiple 
                          accept="image/*,application/pdf" 
                          onChange={(e) => handleGlobalFileUpload(e.target.files, 'budget')} 
                        />
                      </label>
                      {budgetFiles.length > 0 && (
                        <div className="space-y-1">
                          {budgetFiles.map((file, idx) => (
                            <div key={idx} className="flex items-center justify-between bg-gray-50 p-2 rounded-lg text-[10px]">
                              <span className="truncate max-w-[80px] font-medium text-gray-600" title={file.name}>{file.name}</span>
                              <button onClick={() => removeAttachment(idx, 'budget')} className="text-red-500 hover:text-red-700">
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="space-y-2">
                      <label className="flex flex-col items-center justify-center w-full h-20 border-2 border-dashed border-gray-200 rounded-xl cursor-pointer hover:bg-gray-50 transition-all group">
                        <div className="flex flex-col items-center justify-center">
                          <FileCheck className="w-4 h-4 text-gray-400 group-hover:text-blue-500 mb-1" />
                          <p className="text-[10px] font-bold uppercase text-gray-400 group-hover:text-blue-500">Nota Fiscal</p>
                        </div>
                        <input 
                          type="file" 
                          className="hidden" 
                          multiple 
                          accept="image/*,application/pdf" 
                          onChange={(e) => handleGlobalFileUpload(e.target.files, 'invoice')} 
                        />
                      </label>
                      {invoiceFiles.length > 0 && (
                        <div className="space-y-1">
                          {invoiceFiles.map((file, idx) => (
                            <div key={idx} className="flex items-center justify-between bg-gray-50 p-2 rounded-lg text-[10px]">
                              <span className="truncate max-w-[80px] font-medium text-gray-600" title={file.name}>{file.name}</span>
                              <button onClick={() => removeAttachment(idx, 'invoice')} className="text-red-500 hover:text-red-700">
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        </div>

        {/* Footer Info */}
        <footer className="mt-12 text-center text-gray-400 text-sm">
          <p>© 2026 Sistema de Gestão de Frotas - Cálculo Pro Rata de Manutenção</p>
        </footer>
      </div>
    </div>
  );
}
