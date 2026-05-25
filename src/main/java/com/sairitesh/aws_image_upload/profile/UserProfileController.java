package com.sairitesh.aws_image_upload.profile;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("api/v1/user-profile")
@CrossOrigin("*")
public class UserProfileController {

    private final UserProfileService userProfileService;

    @Autowired
    public UserProfileController(UserProfileService userProfileService) {
        this.userProfileService = userProfileService;
    }

    @GetMapping
    public List<UserProfile> getUserProfiles() {
        return userProfileService.getUserProfiles();
    }

    @PostMapping(
            path = "{userProfileId}/image/upload",
            consumes = MediaType.MULTIPART_FORM_DATA_VALUE,
            produces = MediaType.APPLICATION_JSON_VALUE
    )
    public void uploadUserProfileImage(@PathVariable("userProfileId") UUID userProfileId,
                                       @RequestParam("file") MultipartFile file) {
        userProfileService.uploadUserProfileImage(userProfileId, file);
    }

    @GetMapping(path = "{userProfileId}/image/download")
    public ResponseEntity<byte[]> downloadUserProfileImage(
            @PathVariable("userProfileId") UUID userProfileId) {
        byte[] bytes = userProfileService.downloadUserProfileImage(userProfileId);
        String contentType = userProfileService.downloadUserProfileImageContentType(userProfileId);

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.parseMediaType(contentType));
        headers.setContentLength(bytes.length);
        // Browser cache is fine here — we cache-bust via a query param on
        // the client side so updates appear immediately after upload.
        headers.setCacheControl("public, max-age=300");

        return new ResponseEntity<>(bytes, headers, 200);
    }
}
