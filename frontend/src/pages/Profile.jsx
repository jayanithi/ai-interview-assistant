
import React, { useState, useEffect, useRef } from "react";

import {
  Box,
  Paper,
  Typography,
  TextField,
  Button,
  Avatar,
  Stack,
  Divider,
  Chip,
  IconButton,
  Snackbar,
  Alert,
  CircularProgress,
} from "@mui/material";

import {
  CameraAlt,
  Edit,
  Email,
  Person,
  WorkspacePremium,
  Verified,
} from "@mui/icons-material";

import Navbar from "../components/Navbar";
import axios from "axios";

const API_URL = "http://127.0.0.1:8000/api/accounts/profile/";

// Convert backend relative image path into a usable URL
const getImageUrl = (avatar) => {
  if (!avatar || typeof avatar !== "string") return "";

  if (
    avatar.startsWith("http://") ||
    avatar.startsWith("https://") ||
    avatar.startsWith("blob:") ||
    avatar.startsWith("data:")
  ) {
    return avatar;
  }

  const mediaPath = avatar.startsWith("/")
    ? avatar
    : `/${avatar}`;

  return `http://127.0.0.1:8000${mediaPath}`;
};

// Safely read saved user
const getSavedUser = () => {
  try {
    return JSON.parse(localStorage.getItem("user") || "{}");
  } catch {
    return {};
  }
};

const Profile = () => {
  const token = localStorage.getItem("access");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [preview, setPreview] = useState("");
  const [selectedImage, setSelectedImage] = useState(null);

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [profileLoading, setProfileLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  const fileInputRef = useRef(null);
  const previewRef = useRef(null);

  // =========================
  // LOAD PROFILE FROM BACKEND
  // =========================
  useEffect(() => {
    let mounted = true;

    const fetchProfile = async () => {
      try {
        if (!token) {
          setErrorMessage("Please login again.");
          return;
        }

        const response = await axios.get(API_URL, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (!mounted) return;

        const userData = response.data;

        setName(userData.name || userData.username || "");
        setEmail(userData.email || "");
        setPreview(getImageUrl(userData.avatar));

        // Keep local user details synchronized
        const oldUser = getSavedUser();

        localStorage.setItem(
          "user",
          JSON.stringify({
            ...oldUser,
            ...userData,
            avatar: userData.avatar || "",
          })
        );
      } catch (error) {
        console.error("PROFILE FETCH ERROR:", error);

        if (!mounted) return;

        // Fallback to cached details if API fails
        const savedUser = getSavedUser();

        setName(savedUser.name || savedUser.username || "");
        setEmail(savedUser.email || "");
        setPreview(getImageUrl(savedUser.avatar));

        setErrorMessage(
          error.response?.data?.detail ||
          "Unable to load profile. Please check your connection."
        );
      } finally {
        if (mounted) {
          setProfileLoading(false);
        }
      }
    };

    fetchProfile();

    return () => {
      mounted = false;

      if (previewRef.current) {
        URL.revokeObjectURL(previewRef.current);
      }
    };
  }, [token]);

  // =========================
  // IMAGE CHANGE
  // =========================
  const handleImageChange = (e) => {
    const file = e.target.files?.[0];

    if (!file) return;

    // Validate image type
    if (!file.type.startsWith("image/")) {
      alert("Please select a valid image.");
      e.target.value = "";
      return;
    }

    // Validate file size: 5 MB
    if (file.size > 5 * 1024 * 1024) {
      alert("Image size must be less than 5 MB.");
      e.target.value = "";
      return;
    }

    // Remove previous temporary preview URL
    if (previewRef.current) {
      URL.revokeObjectURL(previewRef.current);
    }

    const imageUrl = URL.createObjectURL(file);

    previewRef.current = imageUrl;

    setSelectedImage(file);
    setPreview(imageUrl);
  };

  // =========================
  // SAVE PROFILE
  // =========================
  const handleSave = async () => {
    try {
      setLoading(true);

      if (!token) {
        alert("Session expired. Please login again.");
        return;
      }

      const formData = new FormData();

      formData.append("name", name);
      formData.append("email", email);

      // Send actual image file, not blob URL
      if (selectedImage) {
        formData.append("avatar", selectedImage);
      }

      const response = await axios.put(API_URL, formData, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const updatedUser = response.data;

      // Backend must return the saved avatar path/URL
      const savedAvatar = updatedUser.avatar || "";

      const oldUser = getSavedUser();

      const mergedUser = {
        ...oldUser,
        ...updatedUser,
        name: updatedUser.name || name,
        email: updatedUser.email || email,
        avatar: savedAvatar,
      };

      // Synchronize local user data
      localStorage.setItem("user", JSON.stringify(mergedUser));

      setName(mergedUser.name);
      setEmail(mergedUser.email);
      setPreview(getImageUrl(savedAvatar));

      setSelectedImage(null);

      if (previewRef.current) {
        URL.revokeObjectURL(previewRef.current);
        previewRef.current = null;
      }

      setOpen(true);
    } catch (error) {
      console.error("PROFILE UPDATE ERROR:", error);

      alert(
        error.response?.data?.detail ||
        error.response?.data?.message ||
        JSON.stringify(error.response?.data || {}) ||
        "Profile Update Failed"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Navbar />

      <Box
        sx={{
          minHeight: "100vh",
          backgroundColor: "background.default",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          p: { xs: 2, sm: 3, md: 4 },
        }}
      >
        <Paper
          elevation={0}
          sx={{
            width: "100%",
            maxWidth: "1100px",
            borderRadius: { xs: "22px", sm: "35px" },
            overflow: "hidden",
            backgroundColor: "background.paper",
            backdropFilter: "blur(20px)",
            border: "1px solid",
            borderColor: (theme) =>
              theme.palette.mode === "dark"
                ? "rgba(255,255,255,0.25)"
                : theme.palette.divider,
            boxShadow: (theme) =>
              theme.palette.mode === "dark"
                ? "0px 25px 80px rgba(0,0,0,0.45)"
                : "0px 25px 60px rgba(15,23,42,0.12)",
          }}
        >
          <Stack
            direction={{
              xs: "column",
              md: "row",
            }}
          >
            {/* LEFT PROFILE */}
            <Box
              sx={{
                width: {
                  xs: "100%",
                  md: "38%",
                },
                backgroundColor: "background.default",
                p: { xs: 3, sm: 4, md: 5 },
                color: "text.primary",
                position: "relative",
              }}
            >
              {/* GLOW */}
              <Box
                sx={{
                  position: "absolute",
                  width: 250,
                  height: 250,
                  borderRadius: "50%",
                  background: (theme) =>
                    theme.palette.mode === "dark"
                      ? "rgba(255,255,255,0.12)"
                      : "rgba(37,99,235,0.10)",
                  top: -80,
                  right: -80,
                }}
              />

              {/* PROFILE IMAGE */}
              <Box sx={{ textAlign: "center", position: "relative" }}>
                <Box
                  sx={{
                    position: "relative",
                    width: "fit-content",
                    margin: "auto",
                  }}
                >
                  <Avatar
                    src={preview || undefined}
                    sx={{
                      width: { xs: 112, sm: 150 },
                      height: { xs: 112, sm: 150 },
                      margin: "auto",
                      border: "5px solid",
                      borderColor: "divider",
                      boxShadow:
                        "0px 15px 40px rgba(0,0,0,0.35)",
                      fontSize: "55px",
                      fontWeight: "bold",
                    }}
                  >
                    {name?.charAt(0)?.toUpperCase()}
                  </Avatar>

                  {/* CAMERA BUTTON */}
                  <IconButton
                    component="label"
                    disabled={profileLoading || loading}
                    sx={{
                      position: "absolute",
                      bottom: 5,
                      right: 5,
                      bgcolor: "background.paper",
                      color: "primary.main",
                      "&:hover": {
                        bgcolor: "action.hover",
                      },
                    }}
                  >
                    <CameraAlt color="primary" />

                    <input
                      ref={fileInputRef}
                      hidden
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleImageChange}
                    />
                  </IconButton>
                </Box>

                {profileLoading && (
                  <CircularProgress size={20} sx={{ mt: 2 }} />
                )}

                <Typography
                  variant="h4"
                  fontWeight="bold"
                  mt={3}
                  sx={{
                    overflowWrap: "anywhere",
                    fontSize: {
                      xs: "1.5rem",
                      sm: "2.125rem",
                    },
                  }}
                >
                  {name}
                </Typography>

                <Typography
                  sx={{
                    opacity: 0.85,
                    mt: 1,
                    overflowWrap: "anywhere",
                  }}
                >
                  {email}
                </Typography>

                {/* BADGES */}
                <Stack
                  direction="row"
                  spacing={1}
                  mt={3}
                  sx={{
                    justifyContent: "center",
                    flexWrap: "wrap",
                  }}
                >
                  <Chip
                    icon={<Verified />}
                    label="Verified"
                    sx={{
                      bgcolor: "action.hover",
                      color: "text.primary",
                    }}
                  />

                  <Chip
                    icon={<WorkspacePremium />}
                    label="Premium"
                    sx={{
                      bgcolor: "action.hover",
                      color: "text.primary",
                    }}
                  />
                </Stack>
              </Box>

              {/* STATS */}
              <Box mt={6}>
                <Paper
                  elevation={0}
                  sx={{
                    p: 3,
                    borderRadius: "25px",
                    bgcolor: "action.hover",
                    backdropFilter: "blur(10px)",
                  }}
                >
                  <Typography fontWeight="bold" mb={2}>
                    AI Interview Stats
                  </Typography>

                  <Stack spacing={2}>
                    <Box>
                      <Typography variant="body2">
                        Interviews Completed
                      </Typography>

                      <Typography variant="h5" fontWeight="bold">
                        24
                      </Typography>
                    </Box>

                    <Divider
                      sx={{
                        borderColor: (theme) =>
                          theme.palette.mode === "dark"
                            ? "rgba(255,255,255,0.2)"
                            : theme.palette.divider,
                      }}
                    />

                    <Box>
                      <Typography variant="body2">
                        Resume Score
                      </Typography>

                      <Typography variant="h5" fontWeight="bold">
                        92%
                      </Typography>
                    </Box>

                    <Divider
                      sx={{
                        borderColor: (theme) =>
                          theme.palette.mode === "dark"
                            ? "rgba(255,255,255,0.2)"
                            : theme.palette.divider,
                      }}
                    />

                    <Box>
                      <Typography variant="body2">
                        AI Accuracy
                      </Typography>

                      <Typography variant="h5" fontWeight="bold">
                        95%
                      </Typography>
                    </Box>
                  </Stack>
                </Paper>
              </Box>
            </Box>

            {/* RIGHT SETTINGS */}
            <Box
              sx={{
                flex: 1,
                p: { xs: 3, sm: 4, md: 6 },
              }}
            >
              {/* HEADER */}
              <Box mb={5}>
                <Typography
                  variant="h3"
                  fontWeight="bold"
                  sx={{
                    color: "text.primary",
                    fontSize: {
                      xs: "1.75rem",
                      sm: "2.25rem",
                      md: "3rem",
                    },
                  }}
                >
                  Profile Settings
                </Typography>

                <Typography
                  sx={{
                    color: "text.secondary",
                    mt: 1,
                  }}
                >
                  Update your profile information.
                </Typography>
              </Box>

              {/* FORM */}
              <Stack spacing={4}>
                {/* NAME */}
                <Box>
                  <Typography
                    color="text.secondary"
                    mb={1}
                    fontWeight="bold"
                  >
                    Full Name
                  </Typography>

                  <TextField
                    fullWidth
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter your full name"
                    slotProps={{
                      input: {
                        startAdornment: (
                          <Person
                            sx={{
                              mr: 1,
                              color: "text.secondary",
                            }}
                          />
                        ),
                      },
                    }}
                    sx={{
                      "& .MuiOutlinedInput-root": {
                        borderRadius: "18px",
                        backgroundColor: "background.default",
                        color: "text.primary",
                      },
                      "& fieldset": {
                        borderColor: "divider",
                      },
                    }}
                  />
                </Box>

                {/* EMAIL */}
                <Box>
                  <Typography
                    color="text.secondary"
                    mb={1}
                    fontWeight="bold"
                  >
                    Email Address
                  </Typography>

                  <TextField
                    fullWidth
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter your email"
                    slotProps={{
                      input: {
                        startAdornment: (
                          <Email
                            sx={{
                              mr: 1,
                              color: "text.secondary",
                            }}
                          />
                        ),
                      },
                    }}
                    sx={{
                      "& .MuiOutlinedInput-root": {
                        borderRadius: "18px",
                        backgroundColor: "background.default",
                        color: "text.primary",
                      },
                      "& fieldset": {
                        borderColor: "divider",
                      },
                    }}
                  />
                </Box>

                {/* ACCOUNT INFO */}
                <Paper
                  elevation={0}
                  sx={{
                    p: { xs: 2, sm: 3, md: 4 },
                    borderRadius: "25px",
                    backgroundColor: "background.default",
                    border: "1px solid",
                    borderColor: "divider",
                  }}
                >
                  <Typography
                    variant="h6"
                    fontWeight="bold"
                    color="text.primary"
                    mb={3}
                  >
                    Account Information
                  </Typography>

                  <Stack spacing={3}>
                    <Box>
                      <Typography
                        color="text.secondary"
                        variant="body2"
                      >
                        Account Type
                      </Typography>

                      <Typography
                        color="text.primary"
                        fontWeight="bold"
                      >
                        Premium User
                      </Typography>
                    </Box>

                    <Divider sx={{ borderColor: "divider" }} />

                    <Box>
                      <Typography
                        color="text.secondary"
                        variant="body2"
                      >
                        Member Since
                      </Typography>

                      <Typography
                        color="text.primary"
                        fontWeight="bold"
                      >
                        July 2025
                      </Typography>
                    </Box>
                  </Stack>
                </Paper>

                {/* SAVE BUTTON */}
                <Button
                  variant="contained"
                  size="large"
                  startIcon={<Edit />}
                  onClick={handleSave}
                  disabled={loading || profileLoading}
                  sx={{
                    py: 1.8,
                    borderRadius: "18px",
                    fontSize: "16px",
                    fontWeight: "bold",
                    textTransform: "none",
                    background:
                      "linear-gradient(135deg,#2563EB,#7C3AED)",
                    boxShadow:
                      "0px 15px 40px rgba(37,99,235,0.35)",
                    "&:hover": {
                      background:
                        "linear-gradient(135deg,#1D4ED8,#6D28D9)",
                    },
                  }}
                >
                  {loading ? "Saving..." : "Save Profile Changes"}
                </Button>
              </Stack>
            </Box>
          </Stack>
        </Paper>

        {/* SUCCESS MESSAGE */}
        <Snackbar
          open={open}
          autoHideDuration={3000}
          onClose={() => setOpen(false)}
          anchorOrigin={{
            vertical: "top",
            horizontal: "right",
          }}
          sx={{
            width: {
              xs: "calc(100% - 32px)",
              sm: "auto",
            },
          }}
        >
          <Alert severity="success" variant="filled">
            Profile Updated Successfully
          </Alert>
        </Snackbar>

        {/* ERROR MESSAGE */}
        <Snackbar
          open={Boolean(errorMessage)}
          autoHideDuration={4000}
          onClose={() => setErrorMessage("")}
          anchorOrigin={{
            vertical: "top",
            horizontal: "right",
          }}
        >
          <Alert
            severity="error"
            variant="filled"
            onClose={() => setErrorMessage("")}
          >
            {errorMessage}
          </Alert>
        </Snackbar>
      </Box>
    </>
  );
};

export default Profile;
