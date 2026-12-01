package com.chatakedar.khazana.service;

import com.chatakedar.khazana.dto.AddressDTO;
import com.chatakedar.khazana.dto.AddressRequest;
import com.chatakedar.khazana.entity.Address;
import com.chatakedar.khazana.entity.User;
import com.chatakedar.khazana.exception.ResourceNotFoundException;
import com.chatakedar.khazana.repository.AddressRepository;
import com.chatakedar.khazana.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class AddressService {

    private final AddressRepository addressRepository;
    private final UserRepository userRepository;

    public AddressService(AddressRepository addressRepository, UserRepository userRepository) {
        this.addressRepository = addressRepository;
        this.userRepository = userRepository;
    }

    private User getUserByEmail(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with email: " + email));
    }

    public List<AddressDTO> getUserAddresses(String email) {
        User user = getUserByEmail(email);
        List<Address> addresses = addressRepository.findByUserId(user.getId());
        return addresses.stream().map(this::mapToDTO).collect(Collectors.toList());
    }

    @Transactional
    public AddressDTO addAddress(String email, AddressRequest request) {
        User user = getUserByEmail(email);

        // If this is default, or if it's the user's first address, set as default
        List<Address> existing = addressRepository.findByUserId(user.getId());
        boolean shouldBeDefault = Boolean.TRUE.equals(request.getIsDefault()) || existing.isEmpty();

        if (shouldBeDefault) {
            existing.forEach(a -> a.setDefault(false));
            addressRepository.saveAll(existing);
        }

        Address address = new Address();
        address.setUser(user);
        address.setFullName(request.getFullName());
        address.setPhone(request.getPhone());
        address.setHouseNumber(request.getHouseNumber());
        address.setStreet(request.getStreet());
        address.setArea(request.getArea());
        address.setCity(request.getCity());
        address.setState(request.getState());
        address.setPincode(request.getPincode());
        address.setAddressType(request.getAddressType());
        address.setDefault(shouldBeDefault);

        Address saved = addressRepository.save(address);
        return mapToDTO(saved);
    }

    @Transactional
    public AddressDTO updateAddress(String email, Long id, AddressRequest request) {
        User user = getUserByEmail(email);
        Address address = addressRepository.findByIdAndUserId(id, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Address not found with id: " + id));

        if (Boolean.TRUE.equals(request.getIsDefault()) && !address.isDefault()) {
            List<Address> existing = addressRepository.findByUserId(user.getId());
            existing.forEach(a -> a.setDefault(false));
            addressRepository.saveAll(existing);
            address.setDefault(true);
        }

        address.setFullName(request.getFullName());
        address.setPhone(request.getPhone());
        address.setHouseNumber(request.getHouseNumber());
        address.setStreet(request.getStreet());
        address.setArea(request.getArea());
        address.setCity(request.getCity());
        address.setState(request.getState());
        address.setPincode(request.getPincode());
        address.setAddressType(request.getAddressType());

        Address updated = addressRepository.save(address);
        return mapToDTO(updated);
    }

    @Transactional
    public void deleteAddress(String email, Long id) {
        User user = getUserByEmail(email);
        Address address = addressRepository.findByIdAndUserId(id, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Address not found with id: " + id));

        addressRepository.delete(address);
    }

    public AddressDTO mapToDTO(Address address) {
        return new AddressDTO(
                address.getId(),
                address.getFullName(),
                address.getPhone(),
                address.getHouseNumber(),
                address.getStreet(),
                address.getArea(),
                address.getCity(),
                address.getState(),
                address.getPincode(),
                address.getAddressType(),
                address.isDefault(),
                address.getFormattedAddress()
        );
    }
}
