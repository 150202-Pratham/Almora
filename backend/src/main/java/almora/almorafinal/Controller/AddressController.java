package almora.almorafinal.Controller;

import almora.almorafinal.DTO.AddressDTO;
import almora.almorafinal.DTO.AddressRequest;
import almora.almorafinal.Entities.Address;
import almora.almorafinal.Services.AddressService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/addresses")
public class AddressController {

    private final AddressService addressService;

    public AddressController(AddressService addressService) {
        this.addressService = addressService;
    }

    @PostMapping("/user/{userId}")
    public ResponseEntity<Map<String, Object>> addAddress(@PathVariable Long userId,
                                                          @Valid @RequestBody AddressRequest request) {
        Address address = new Address();
        address.setFullName(request.getFullName());
        address.setPhoneNumber(request.getPhoneNumber());
        address.setStreet(request.getStreet());
        address.setCity(request.getCity());
        address.setState(request.getState());
        address.setPostalCode(request.getPostalCode());
        address.setCountry(request.getCountry());
        address.setDefaultAddress(request.isDefaultAddress());

        AddressDTO saved = addressService.saveAddress(userId, address);
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "message", "Address saved successfully",
                "addressId", saved.getId(),
                "address", saved
        ));
    }

    @GetMapping("/user/{userId}")
    public ResponseEntity<List<AddressDTO>> getAddresses(@PathVariable Long userId) {
        return ResponseEntity.ok(addressService.getAddressesByUser(userId));
    }

    @DeleteMapping("/{addressId}")
    public ResponseEntity<Map<String, String>> deleteAddress(@PathVariable Long addressId) {
        addressService.deleteAddress(addressId);
        return ResponseEntity.ok(Map.of("message", "Address deleted successfully"));
    }
}
