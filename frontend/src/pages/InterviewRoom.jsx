
import React, {
  useEffect,
  useState,
  useRef
} from "react";

import {
  Box,
  Typography,
  Button,
  Container,
  Paper,
  TextField,
  Stack,
  Chip,
  LinearProgress,
  Avatar,
  CircularProgress
} from "@mui/material";

import {
  Mic as MicIcon,
  Send as SendIcon,
  AutoAwesome,
  Psychology,
  Timer,
  GraphicEq
} from "@mui/icons-material";

import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import axios from "axios";

import Navbar from "../components/Navbar";

function InterviewRoom() {

  // ==========================================
  // STATES
  // ==========================================

  const [questions, setQuestions] = useState([]);

  const [currentIndex, setCurrentIndex] = useState(0);

  const [answer, setAnswer] = useState("");

  const [feedback, setFeedback] = useState("");

  const [score, setScore] = useState(0);

  const [technicalScore, setTechnicalScore] = useState(0);

  const [communicationScore, setCommunicationScore] = useState(0);

  const [confidenceScore, setConfidenceScore] = useState(0);

  const [loading, setLoading] = useState(false);

  const [isStarting, setIsStarting] = useState(false);

  const [isListening, setIsListening] = useState(false);

  const [role, setRole] = useState("frontend");

  const [interviewStarted, setInterviewStarted] = useState(false);

  const navigate = useNavigate();

  // ==========================================
  // REFS
  // ==========================================

  const recognitionRef = useRef(null);

  const timerRef = useRef(null);

  const startRequestRef = useRef(false);

  const submitRequestRef = useRef(false);

  // ==========================================
  // TIMER
  // ==========================================

  const INTERVIEW_TIME = 30 * 60;

  const [timeLeft, setTimeLeft] = useState(INTERVIEW_TIME);

  // ==========================================
  // PROGRESS
  // ==========================================

  const progress =
    questions.length === 7
      ? ((currentIndex + 1) / 7) * 100
      : 0;

  // ==========================================
  // ROLE SELECTION
  // ==========================================

  const selectRole = (selectedRole) => {

    if (interviewStarted || isStarting) {
      return;
    }

    setRole(selectedRole);

    setQuestions([]);

    setCurrentIndex(0);

    setAnswer("");

    setFeedback("");

    setScore(0);

    setTechnicalScore(0);

    setCommunicationScore(0);

    setConfidenceScore(0);

    setTimeLeft(INTERVIEW_TIME);
  };

  // ==========================================
  // START INTERVIEW
  // ==========================================

  const fetchQuestion = async () => {

    if (startRequestRef.current || isStarting) {
      return;
    }

    try {

      startRequestRef.current = true;

      setIsStarting(true);

      setInterviewStarted(false);

      setQuestions([]);

      setCurrentIndex(0);

      setAnswer("");

      setFeedback("");

      setScore(0);

      setTechnicalScore(0);

      setCommunicationScore(0);

      setConfidenceScore(0);

      setTimeLeft(INTERVIEW_TIME);

      if (timerRef.current) {
        clearInterval(timerRef.current);
      }

      const response = await axios.get(
        "http://127.0.0.1:8000/api/interview/start/",
        {
          params: {
            role: role
          }
        }
      );

      console.log(
        "INTERVIEW API RESPONSE:",
        response.data
      );

      const receivedQuestions = response.data.questions;

      // Validate backend response

      if (!response.data.success) {

        throw new Error(
          response.data.message ||
          "Question generation failed"
        );

      }

      if (
        !Array.isArray(receivedQuestions) ||
        receivedQuestions.length !== 7
      ) {

        throw new Error(
          "Backend must return exactly 7 questions"
        );

      }

      const validQuestions = receivedQuestions.every(
        question =>
          typeof question === "string" &&
          question.trim().length > 0
      );

      if (!validQuestions) {

        throw new Error(
          "Invalid questions received from backend"
        );

      }

      // Set questions

      setQuestions(receivedQuestions);

      setCurrentIndex(0);

      setInterviewStarted(true);

      console.log("SELECTED ROLE:", role);

      console.log(
        "TOTAL QUESTIONS:",
        receivedQuestions.length
      );

    } catch (error) {

      console.error(
        "QUESTION FETCH ERROR:",
        error.response?.data || error.message
      );

      setQuestions([]);

      setCurrentIndex(0);

      setInterviewStarted(false);

      alert(
        error.response?.data?.message ||
        error.message ||
        "Failed to load interview questions"
      );

    } finally {

      setIsStarting(false);

      startRequestRef.current = false;

    }

  };

  // ==========================================
  // INTERVIEW TIMER
  // ==========================================

  useEffect(() => {

    if (!interviewStarted) {
      return;
    }

    timerRef.current = setInterval(() => {

      setTimeLeft((previousTime) => {

        if (previousTime <= 1) {

          clearInterval(timerRef.current);

          setInterviewStarted(false);

          if (recognitionRef.current) {
            recognitionRef.current.stop();
          }

          alert("Interview Time Completed");

          navigate("/dashboard");

          return 0;

        }

        return previousTime - 1;

      });

    }, 1000);

    return () => {

      if (timerRef.current) {
        clearInterval(timerRef.current);
      }

    };

  }, [interviewStarted, navigate]);

  // ==========================================
  // SUBMIT ANSWER
  // ==========================================

  const handleSubmit = async () => {

    if (!interviewStarted) {
      alert("Please start the interview first");
      return;
    }

    if (questions.length !== 7) {
      alert("Interview questions are not loaded correctly");
      return;
    }

    if (!answer.trim()) {
      alert("Please enter your answer");
      return;
    }

    if (submitRequestRef.current || loading) {
      return;
    }

    try {

      submitRequestRef.current = true;

      setLoading(true);

      const token = localStorage.getItem("access");

      if (!token) {

        alert("Authentication required. Please login again.");

        navigate("/login");

        return;

      }

      const response = await axios.post(

        "http://127.0.0.1:8000/api/interview/submit-answer/",

        {
          role: role,
          question: questions[currentIndex],
          answer: answer.trim()
        },

        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }

      );

      console.log(
        "ANSWER EVALUATION:",
        response.data
      );

      if (!response.data.success) {

        throw new Error(
          response.data.message ||
          "Answer evaluation failed"
        );

      }

      // Update feedback

      setFeedback(
        response.data.feedback || ""
      );

      setScore(
        response.data.score || 0
      );

      setTechnicalScore(
        response.data.technical_score || 0
      );

      setCommunicationScore(
        response.data.communication_score || 0
      );

      setConfidenceScore(
        response.data.confidence_score || 0
      );

      setAnswer("");

      // Move to next question

      if (currentIndex < 6) {

        setCurrentIndex((previousIndex) => previousIndex + 1);

      } else {

        // Interview completed after question 7

        if (timerRef.current) {
          clearInterval(timerRef.current);
        }

        setInterviewStarted(false);

        alert(
          `${role.toUpperCase()} Interview Completed`
        );

        navigate("/dashboard");

      }

    } catch (error) {

      console.error(
        "SUBMIT ANSWER ERROR:",
        error.response?.data || error.message
      );

      alert(
        error.response?.data?.message ||
        error.message ||
        "Submission Failed"
      );

    } finally {

      setLoading(false);

      submitRequestRef.current = false;

    }

  };

  // ==========================================
  // SPEECH RECOGNITION
  // ==========================================

  const startSpeechRecognition = () => {

    if (!interviewStarted) {

      alert("Please start the interview first");

      return;

    }

    const SpeechRecognition =
      window.SpeechRecognition ||
      window.webkitSpeechRecognition;

    if (!SpeechRecognition) {

      alert(
        "Speech Recognition Not Supported In This Browser"
      );

      return;

    }

    const recognition = new SpeechRecognition();

    recognitionRef.current = recognition;

    recognition.continuous = true;

    recognition.interimResults = true;

    recognition.lang = "en-US";

    recognition.onresult = (event) => {

      let transcript = "";

      for (
        let i = 0;
        i < event.results.length;
        i++
      ) {

        transcript +=
          event.results[i][0].transcript + " ";

      }

      setAnswer(transcript.trim());

    };

    recognition.onerror = (event) => {

      console.log(
        "Speech Error:",
        event.error
      );

      setIsListening(false);

    };

    recognition.onend = () => {

      setIsListening(false);

    };

    try {

      recognition.start();

      setIsListening(true);

    } catch (error) {

      console.error(
        "Speech recognition start error:",
        error
      );

      setIsListening(false);

    }

  };

  // ==========================================
  // STOP SPEECH RECOGNITION
  // ==========================================

  const stopSpeechRecognition = () => {

    if (recognitionRef.current) {

      recognitionRef.current.stop();

      setIsListening(false);

    }

  };

  // ==========================================
  // CLEANUP
  // ==========================================

  useEffect(() => {

    return () => {

      if (timerRef.current) {
        clearInterval(timerRef.current);
      }

      if (recognitionRef.current) {

        try {
          recognitionRef.current.stop();
        } catch (error) {
          console.log(error);
        }

      }

    };

  }, []);

  // ==========================================
  // RETURN UI
  // ==========================================

  return (

    <>

      <Navbar />

      <Box
        sx={{
          minHeight: "100vh",
          backgroundColor: "background.default",
          position: "relative",
          overflow: "hidden",
          py: { xs: 3, sm: 5, md: 8 }
        }}
      >

        {/* GLOW EFFECTS */}

        <Box
          sx={{
            position: "absolute",
            width: 350,
            height: 350,
            background: "rgba(59,130,246,0.25)",
            filter: "blur(120px)",
            borderRadius: "50%",
            top: -100,
            right: -100
          }}
        />

        <Box
          sx={{
            position: "absolute",
            width: 300,
            height: 300,
            background: "rgba(168,85,247,0.25)",
            filter: "blur(120px)",
            borderRadius: "50%",
            bottom: -100,
            left: -100
          }}
        />

        <Container maxWidth="lg">

          <motion.div
            initial={{ opacity: 0, y: 60 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
          >

            {/* HEADER */}

            <Paper
              elevation={0}
              sx={{
                p: { xs: 2, sm: 3, md: 4 },
                mb: 4,
                borderRadius: "28px",
                backgroundColor: "background.paper",
                backdropFilter: "blur(16px)",
                border: "1px solid",
                borderColor: "divider",
                color: "text.primary"
              }}
            >

              <Stack
                direction={{
                  xs: "column",
                  md: "row"
                }}
                spacing={3}
                sx={{
                  justifyContent: "space-between",
                  alignItems: {
                    xs: "flex-start",
                    md: "center"
                  }
                }}
              >

                <Box>

                  <Chip
                    icon={<AutoAwesome />}
                    label="AI Powered Mock Interview"
                    sx={{
                      mb: 2,
                      color: "white",
                      background:
                        "linear-gradient(90deg, #3b82f6, #8b5cf6)",
                      fontWeight: 600
                    }}
                  />

                  <Typography
                    variant="h3"
                    sx={{
                      fontWeight: 800,
                      mb: 1,
                      fontSize: {
                        xs: "1.8rem",
                        sm: "2.25rem",
                        md: "3rem"
                      }
                    }}
                  >
                    Interview Room
                  </Typography>

                  <Typography
                    sx={{
                      color: "rgba(255,255,255,0.7)"
                    }}
                  >
                    Practice interviews with AI
                  </Typography>

                </Box>

                {/* ROLE SELECTION */}

                <Box
                  sx={{
                    mt: { xs: 2, md: 3 },
                    minWidth: 0
                  }}
                >

                  <Typography sx={{ mb: 2 }}>
                    Select Interview Role
                  </Typography>

                  <Stack
                    direction="row"
                    spacing={1}
                    useFlexGap
                    sx={{ flexWrap: "wrap" }}
                  >

                    <Button
                      disabled={interviewStarted || isStarting}
                      variant={
                        role === "frontend"
                          ? "contained"
                          : "outlined"
                      }
                      onClick={() => selectRole("frontend")}
                    >
                      Frontend
                    </Button>

                    <Button
                      disabled={interviewStarted || isStarting}
                      variant={
                        role === "backend"
                          ? "contained"
                          : "outlined"
                      }
                      onClick={() => selectRole("backend")}
                    >
                      Backend
                    </Button>

                    <Button
                      disabled={interviewStarted || isStarting}
                      variant={
                        role === "fullstack"
                          ? "contained"
                          : "outlined"
                      }
                      onClick={() => selectRole("fullstack")}
                    >
                      Full Stack
                    </Button>

                    <Button
                      disabled={interviewStarted || isStarting}
                      variant={
                        role === "aiml"
                          ? "contained"
                          : "outlined"
                      }
                      onClick={() => selectRole("aiml")}
                    >
                      AI / ML
                    </Button>

                  </Stack>

                  {/* START INTERVIEW BUTTON */}

                  <Button
                    fullWidth
                    variant="contained"
                    onClick={fetchQuestion}
                    disabled={
                      isStarting ||
                      interviewStarted
                    }
                    sx={{
                      mt: 2,
                      py: 1.3,
                      borderRadius: "12px",
                      background:
                        "linear-gradient(90deg,#3b82f6,#8b5cf6)"
                    }}
                  >

                    {isStarting ? (

                      <>
                        <CircularProgress
                          size={18}
                          color="inherit"
                          sx={{ mr: 1 }}
                        />

                        Generating Questions...

                      </>

                    ) : (

                      interviewStarted
                        ? "Interview In Progress"
                        : "Start Interview"

                    )}

                  </Button>

                </Box>

                {/* TIMER AND AI STATUS */}

                <Stack
                  direction="row"
                  spacing={{ xs: 1, sm: 2 }}
                  useFlexGap
                  sx={{ flexWrap: "wrap" }}
                >

                  <Paper
                    sx={{
                      px: { xs: 2, sm: 3 },
                      py: 2,
                      borderRadius: "20px",
                      backgroundColor: "background.default",
                      color: "text.primary"
                    }}
                  >

                    <Stack
                      direction="row"
                      spacing={1}
                    >

                      <Timer />

                      <Typography>

                        {String(
                          Math.floor(timeLeft / 60)
                        ).padStart(2, "0")}

                        :

                        {String(
                          timeLeft % 60
                        ).padStart(2, "0")}

                      </Typography>

                    </Stack>

                  </Paper>

                  <Paper
                    sx={{
                      px: { xs: 2, sm: 3 },
                      py: 2,
                      borderRadius: "20px",
                      backgroundColor: "background.default",
                      color: "text.primary"
                    }}
                  >

                    <Stack
                      direction="row"
                      spacing={1}
                    >

                      <Psychology />

                      <Typography>
                        AI Active
                      </Typography>

                    </Stack>

                  </Paper>

                </Stack>

              </Stack>

            </Paper>

            {/* MAIN CARD */}

            <Paper
              elevation={0}
              sx={{
                p: { xs: 2, sm: 3, md: 5 },
                borderRadius: "32px",
                backgroundColor: "background.paper",
                backdropFilter: "blur(20px)",
                border: "1px solid",
                borderColor: "divider",
                color: "text.primary"
              }}
            >

              {/* AI INTERVIEWER */}

              <Stack
                direction={{
                  xs: "column",
                  sm: "row"
                }}
                spacing={2}
                sx={{
                  mb: 4,
                  minWidth: 0,
                  alignItems: {
                    xs: "flex-start",
                    sm: "center"
                  }
                }}
              >

                <Avatar
                  sx={{
                    width: {
                      xs: 52,
                      sm: 65
                    },
                    height: {
                      xs: 52,
                      sm: 65
                    },
                    background:
                      "linear-gradient(135deg, #3b82f6, #8b5cf6)"
                  }}
                >
                  <GraphicEq />
                </Avatar>

                <Box>

                  <Typography
                    variant="h5"
                    sx={{ fontWeight: 700 }}
                  >
                    AI Interviewer
                  </Typography>

                  <Typography
                    sx={{ color: "text.secondary" }}
                  >
                    Senior Recruiter
                  </Typography>

                </Box>

              </Stack>

              {/* PROGRESS */}

              <Box sx={{ mb: 4 }}>

                <Stack
                  direction={{
                    xs: "column",
                    sm: "row"
                  }}
                  spacing={{
                    xs: 0.5,
                    sm: 1
                  }}
                  sx={{
                    mb: 1,
                    justifyContent: "space-between",
                    alignItems: {
                      xs: "flex-start",
                      sm: "center"
                    }
                  }}
                >

                  <Typography>
                    Interview Progress
                  </Typography>

                  <Typography
                    sx={{
                      color: "#3b82f6",
                      fontWeight: 700
                    }}
                  >
                    {Math.round(progress)}%
                  </Typography>

                </Stack>

                <LinearProgress
                  variant="determinate"
                  value={progress}
                  sx={{
                    height: 10,
                    borderRadius: 10,
                    backgroundColor: "action.hover",
                    "& .MuiLinearProgress-bar": {
                      borderRadius: 10,
                      background:
                        "linear-gradient(90deg, #3b82f6, #8b5cf6)"
                    }
                  }}
                />

              </Box>

              {/* QUESTION */}

              <Paper
                sx={{
                  p: {
                    xs: 2,
                    sm: 3,
                    md: 4
                  },
                  mb: 4,
                  borderRadius: "24px",
                  backgroundColor: "action.hover",
                  border: "1px solid",
                  borderColor: "divider",
                  color: "text.primary"
                }}
              >

                <Typography variant="h6">

                  Question{" "}

                  {questions.length === 7
                    ? currentIndex + 1
                    : 0}

                  {" "}of 7

                </Typography>

                <Typography
                  sx={{
                    mt: 1.5,
                    overflowWrap: "anywhere",
                    lineHeight: 1.7
                  }}
                >

                  {questions.length === 7
                    ? questions[currentIndex]
                    : isStarting
                      ? "Generating your interview questions..."
                      : "Select a role and click Start Interview"}

                </Typography>

              </Paper>

              {/* ANSWER FIELD */}

              <TextField
                fullWidth
                multiline
                rows={8}
                value={answer}
                onChange={(event) =>
                  setAnswer(event.target.value)
                }
                placeholder="Type your answer here..."
                variant="outlined"
                disabled={!interviewStarted || loading}
                sx={{
                  mb: 4,
                  "& .MuiOutlinedInput-root": {
                    borderRadius: "24px",
                    backgroundColor: "background.default",
                    color: "text.primary",

                    "& fieldset": {
                      borderColor: "divider"
                    }
                  },

                  "& textarea": {
                    color: "text.primary"
                  }
                }}
              />

              {/* BUTTONS */}

              <Stack
                direction={{
                  xs: "column",
                  md: "row"
                }}
                spacing={{
                  xs: 1.5,
                  md: 2
                }}
              >

                {/* SPEECH BUTTON */}

                <Button
                  variant="contained"
                  startIcon={<MicIcon />}
                  onClick={startSpeechRecognition}
                  disabled={
                    !interviewStarted ||
                    isListening ||
                    loading
                  }
                  sx={{
                    flex: 1,
                    py: 1.8,
                    borderRadius: "18px"
                  }}
                >
                  {isListening
                    ? "Listening..."
                    : "Start Speaking"}
                </Button>

                {/* STOP SPEECH */}

                <Button
                  color="error"
                  variant="contained"
                  onClick={stopSpeechRecognition}
                  disabled={!isListening}
                  sx={{
                    flex: 1,
                    py: 1.8,
                    borderRadius: "18px"
                  }}
                >
                  Stop Speaking
                </Button>

                {/* SUBMIT ANSWER */}

                <Button
                  variant="contained"
                  endIcon={
                    loading
                      ? <CircularProgress size={20} />
                      : <SendIcon />
                  }
                  onClick={handleSubmit}
                  disabled={
                    loading ||
                    !interviewStarted ||
                    questions.length !== 7 ||
                    !questions[currentIndex]
                  }
                  sx={{
                    flex: 1,
                    py: 1.8,
                    borderRadius: "18px",
                    background:
                      "linear-gradient(90deg,#3b82f6,#8b5cf6)"
                  }}
                >

                  {loading
                    ? "Submitting..."
                    : "Submit Answer"}

                </Button>

              </Stack>

              {/* FEEDBACK */}

              {feedback && (

                <Paper
                  sx={{
                    mt: 5,
                    p: {
                      xs: 2,
                      sm: 3,
                      md: 4
                    },
                    borderRadius: "24px",
                    backgroundColor: "background.paper",
                    color: "text.primary",
                    border: "1px solid",
                    borderColor: "divider"
                  }}
                >

                  <Typography
                    variant="h5"
                    sx={{
                      mb: 2,
                      fontWeight: 700
                    }}
                  >
                    AI Feedback
                  </Typography>

                  <Typography
                    sx={{
                      mb: 2,
                      color: "text.secondary"
                    }}
                  >
                    {feedback}
                  </Typography>

                  <Typography
                    variant="h6"
                    sx={{
                      color: "#3b82f6",
                      fontWeight: 700
                    }}
                  >
                    Score: {score}%
                  </Typography>

                  {/* TECHNICAL SCORE */}

                  <Box sx={{ mt: 3 }}>

                    <Typography sx={{ mb: 1 }}>
                      Technical Skills: {technicalScore}%
                    </Typography>

                    <LinearProgress
                      variant="determinate"
                      value={technicalScore}
                      sx={{
                        height: 8,
                        borderRadius: 5,
                        mb: 2
                      }}
                    />

                    {/* COMMUNICATION SCORE */}

                    <Typography sx={{ mb: 1 }}>
                      Communication: {communicationScore}%
                    </Typography>

                    <LinearProgress
                      variant="determinate"
                      value={communicationScore}
                      sx={{
                        height: 8,
                        borderRadius: 5,
                        mb: 2
                      }}
                    />

                    {/* CONFIDENCE SCORE */}

                    <Typography sx={{ mb: 1 }}>
                      Confidence: {confidenceScore}%
                    </Typography>

                    <LinearProgress
                      variant="determinate"
                      value={confidenceScore}
                      sx={{
                        height: 8,
                        borderRadius: 5
                      }}
                    />

                  </Box>

                </Paper>

              )}

            </Paper>

          </motion.div>

        </Container>

      </Box>

    </>

  );

}

export default InterviewRoom;
