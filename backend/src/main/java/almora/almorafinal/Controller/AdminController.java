package almora.almorafinal.Controller;

import almora.almorafinal.DTO.AdminStatsDTO;
import almora.almorafinal.Services.AdminAnalyticsService;
import almora.almorafinal.Services.ReportService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminController {

    private final AdminAnalyticsService analyticsService;
    private final ReportService reportService;

    @GetMapping("/stats")
    public ResponseEntity<AdminStatsDTO> getStats() {
        return ResponseEntity.ok(analyticsService.getStats());
    }

    @GetMapping("/reports/sales")
    public ResponseEntity<byte[]> downloadSalesReport(@RequestParam(defaultValue = "xlsx") String format) {
        String fmt = format == null ? "xlsx" : format.trim().toLowerCase();
        byte[] bytes;
        String filename;
        MediaType mediaType;
        if ("pdf".equals(fmt)) {
            bytes = reportService.generatePdf();
            filename = "almora-sales-report.pdf";
            mediaType = MediaType.APPLICATION_PDF;
        } else {
            bytes = reportService.generateExcel();
            filename = "almora-sales-report.xlsx";
            mediaType = MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        }
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .contentType(mediaType)
                .body(bytes);
    }
}
