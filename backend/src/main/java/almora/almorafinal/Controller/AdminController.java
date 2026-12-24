package almora.almorafinal.Controller;

import almora.almorafinal.DTO.AdminStatsDTO;
import almora.almorafinal.DTO.UserDTO;
import almora.almorafinal.Entities.User;
import almora.almorafinal.Services.AdminAnalyticsService;
import almora.almorafinal.Services.ReportService;
import almora.almorafinal.Services.UserService;
import almora.almorafinal.common.exception.BadRequestException;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.security.Principal;
import java.util.List;

@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminController {

    private final AdminAnalyticsService analyticsService;
    private final ReportService reportService;
    private final UserService userService;

    public record UpdateRoleRequest(String role) {}

    @GetMapping("/stats")
    public ResponseEntity<AdminStatsDTO> getStats() {
        return ResponseEntity.ok(analyticsService.getStats());
    }

    @GetMapping("/users")
    public ResponseEntity<List<UserDTO>> getUsers() {
        return ResponseEntity.ok(userService.getAllUsers());
    }

    @PutMapping("/users/{id}/role")
    public ResponseEntity<UserDTO> updateUserRole(@PathVariable Long id,
                                                  @RequestBody UpdateRoleRequest req,
                                                  Principal principal) {
        User.Role role;
        try {
            role = User.Role.valueOf(req.role() == null ? "" : req.role().trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new BadRequestException("Role must be USER or ADMIN");
        }
        String actingAdminEmail = principal != null ? principal.getName() : null;
        return ResponseEntity.ok(userService.updateUserRole(id, role, actingAdminEmail));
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
