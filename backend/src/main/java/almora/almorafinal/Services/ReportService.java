package almora.almorafinal.Services;

import almora.almorafinal.Entities.Order;
import almora.almorafinal.Repository.OrderRepository;
import com.lowagie.text.Document;
import com.lowagie.text.Element;
import com.lowagie.text.Font;
import com.lowagie.text.FontFactory;
import com.lowagie.text.PageSize;
import com.lowagie.text.Paragraph;
import com.lowagie.text.Phrase;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import lombok.RequiredArgsConstructor;
import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.ByteArrayOutputStream;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ReportService {

    private final OrderRepository orderRepo;

    private static final DateTimeFormatter DT = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm");

    public byte[] generateExcel() {
        List<Order> orders = orderRepo.findAll();
        try (Workbook wb = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            // Summary sheet
            Sheet summary = wb.createSheet("Summary");
            int r = 0;
            Row h = summary.createRow(r++);
            h.createCell(0).setCellValue("Metric");
            h.createCell(1).setCellValue("Value");
            double revenue = orders.stream()
                    .filter(o -> o.getStatus() == Order.Status.PAID || o.getStatus() == Order.Status.DELIVERED || o.getStatus() == Order.Status.SHIPPED)
                    .mapToDouble(o -> orderTotal(o)).sum();
            long qty = orders.stream()
                    .filter(o -> o.getStatus() == Order.Status.PAID || o.getStatus() == Order.Status.DELIVERED || o.getStatus() == Order.Status.SHIPPED)
                    .flatMap(o -> o.getItems() == null ? java.util.stream.Stream.empty() : o.getItems().stream())
                    .mapToLong(i -> i.getQuantity()).sum();
            addSummaryRow(summary, r++, "Total orders", orders.size());
            addSummaryRow(summary, r++, "Paid/Delivered/Shipped orders", (int) orders.stream().filter(o -> o.getStatus() == Order.Status.PAID || o.getStatus() == Order.Status.DELIVERED || o.getStatus() == Order.Status.SHIPPED).count());
            addSummaryRow(summary, r++, "Total revenue", revenue);
            addSummaryRow(summary, r++, "Total quantity sold", qty);
            addSummaryRow(summary, r++, "Cancelled orders", (int) orders.stream().filter(o -> o.getStatus() == Order.Status.CANCELLED).count());
            summary.autoSizeColumn(0);
            summary.autoSizeColumn(1);

            // Orders sheet
            Sheet ordersSheet = wb.createSheet("Orders");
            String[] orderCols = {"Order ID", "Customer Email", "Status", "Created At", "Total Amount", "Items"};
            Row oh = ordersSheet.createRow(0);
            for (int i = 0; i < orderCols.length; i++) oh.createCell(i).setCellValue(orderCols[i]);
            int rowIdx = 1;
            for (Order o : orders) {
                Row row = ordersSheet.createRow(rowIdx++);
                row.createCell(0).setCellValue(o.getId() == null ? 0 : o.getId());
                row.createCell(1).setCellValue(o.getUser() != null && o.getUser().getEmail() != null ? o.getUser().getEmail() : "");
                row.createCell(2).setCellValue(o.getStatus() == null ? "" : o.getStatus().name());
                row.createCell(3).setCellValue(o.getCreatedAt() == null ? "" : o.getCreatedAt().format(DT));
                row.createCell(4).setCellValue(orderTotal(o));
                row.createCell(5).setCellValue(o.getItems() == null ? 0 : o.getItems().size());
            }
            for (int i = 0; i < orderCols.length; i++) ordersSheet.autoSizeColumn(i);

            // Order items sheet
            Sheet itemsSheet = wb.createSheet("Order Items");
            String[] itemCols = {"Order ID", "Product", "Quantity", "Unit Price", "Subtotal"};
            Row ih = itemsSheet.createRow(0);
            for (int i = 0; i < itemCols.length; i++) ih.createCell(i).setCellValue(itemCols[i]);
            int ir = 1;
            for (Order o : orders) {
                if (o.getItems() == null) continue;
                for (var it : o.getItems()) {
                    Row row = itemsSheet.createRow(ir++);
                    row.createCell(0).setCellValue(o.getId() == null ? 0 : o.getId());
                    row.createCell(1).setCellValue(it.getProduct() != null ? it.getProduct().getName() : "");
                    row.createCell(2).setCellValue(it.getQuantity());
                    row.createCell(3).setCellValue(it.getPrice());
                    row.createCell(4).setCellValue(it.getSubtotal());
                }
            }
            for (int i = 0; i < itemCols.length; i++) itemsSheet.autoSizeColumn(i);

            // Top products sheet
            // aggregate
            Map<String, double[]> agg = new java.util.LinkedHashMap<>();
            for (Order o : orders) {
                if (o.getStatus() != Order.Status.PAID && o.getStatus() != Order.Status.DELIVERED && o.getStatus() != Order.Status.SHIPPED) continue;
                if (o.getItems() == null) continue;
                for (var it : o.getItems()) {
                    if (it.getProduct() == null) continue;
                    String name = it.getProduct().getName();
                    double[] a = agg.computeIfAbsent(name, k -> new double[]{0.0, 0.0});
                    a[0] += it.getQuantity();
                    a[1] += it.getSubtotal();
                }
            }
            Sheet topSheet = wb.createSheet("Top Products");
            String[] topCols = {"Product", "Quantity Sold", "Revenue"};
            Row th = topSheet.createRow(0);
            for (int i = 0; i < topCols.length; i++) th.createCell(i).setCellValue(topCols[i]);
            int tr = 1;
            List<Map.Entry<String, double[]>> sorted = new ArrayList<>(agg.entrySet());
            sorted.sort((a, b) -> Double.compare(b.getValue()[0], a.getValue()[0]));
            for (var e : sorted) {
                Row row = topSheet.createRow(tr++);
                row.createCell(0).setCellValue(e.getKey());
                row.createCell(1).setCellValue(e.getValue()[0]);
                row.createCell(2).setCellValue(e.getValue()[1]);
            }
            for (int i = 0; i < topCols.length; i++) topSheet.autoSizeColumn(i);

            wb.write(out);
            return out.toByteArray();
        } catch (Exception e) {
            throw new RuntimeException("Failed to generate Excel report", e);
        }
    }

    public byte[] generatePdf() {
        List<Order> orders = orderRepo.findAll();
        try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Document doc = new Document(PageSize.A4.rotate());
            PdfWriter.getInstance(doc, out);
            doc.open();

            Font titleFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 16);
            doc.add(new Paragraph("Almora Sales Report", titleFont));
            doc.add(new Paragraph("Generated: " + LocalDateTime.now().format(DT)));
            doc.add(new Paragraph(" "));

            double revenue = orders.stream()
                    .filter(o -> o.getStatus() == Order.Status.PAID || o.getStatus() == Order.Status.DELIVERED || o.getStatus() == Order.Status.SHIPPED)
                    .mapToDouble(o -> orderTotal(o)).sum();
            long qty = orders.stream()
                    .filter(o -> o.getStatus() == Order.Status.PAID || o.getStatus() == Order.Status.DELIVERED || o.getStatus() == Order.Status.SHIPPED)
                    .flatMap(o -> o.getItems() == null ? java.util.stream.Stream.empty() : o.getItems().stream())
                    .mapToLong(i -> i.getQuantity()).sum();

            Font bold = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 12);
            doc.add(new Paragraph("Summary", bold));
            PdfPTable summary = new PdfPTable(2);
            summary.setWidthPercentage(40);
            addPdfRow(summary, "Total orders", String.valueOf(orders.size()));
            addPdfRow(summary, "Total revenue", String.format("%.2f", revenue));
            addPdfRow(summary, "Total quantity sold", String.valueOf(qty));
            addPdfRow(summary, "Cancelled orders", String.valueOf(orders.stream().filter(o -> o.getStatus() == Order.Status.CANCELLED).count()));
            doc.add(summary);
            doc.add(new Paragraph(" "));

            doc.add(new Paragraph("Orders", bold));
            PdfPTable table = new PdfPTable(5);
            table.setWidthPercentage(100);
            String[] cols = {"ID", "Customer", "Status", "Created", "Total"};
            for (String c : cols) {
                PdfPCell cell = new PdfPCell(new Phrase(c, FontFactory.getFont(FontFactory.HELVETICA_BOLD, 10)));
                table.addCell(cell);
            }
            for (Order o : orders) {
                table.addCell(String.valueOf(o.getId()));
                table.addCell(o.getUser() != null && o.getUser().getEmail() != null ? o.getUser().getEmail() : "");
                table.addCell(o.getStatus() == null ? "" : o.getStatus().name());
                table.addCell(o.getCreatedAt() == null ? "" : o.getCreatedAt().format(DT));
                table.addCell(String.format("%.2f", orderTotal(o)));
            }
            doc.add(table);

            doc.close();
            return out.toByteArray();
        } catch (Exception e) {
            throw new RuntimeException("Failed to generate PDF report", e);
        }
    }

    private static double orderTotal(Order o) {
        if (o == null) return 0.0;
        double t = o.getTotalAmount();
        if (t == 0.0) t = o.getTotalPrice();
        return t;
    }

    private void addSummaryRow(Sheet sheet, int rowIndex, String label, Object value) {
        Row row = sheet.createRow(rowIndex);
        row.createCell(0).setCellValue(label);
        Cell c = row.createCell(1);
        if (value instanceof Number) c.setCellValue(((Number) value).doubleValue());
        else c.setCellValue(String.valueOf(value));
    }

    private void addPdfRow(PdfPTable table, String label, String value) {
        table.addCell(label);
        table.addCell(value);
    }
}
