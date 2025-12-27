// server.js - Node.js Backend with MongoDB

const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
require("dotenv").config();
const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// MongoDB Connection

mongoose
  .connect(process.env.MONGO_URI)
  .then(() => console.log("✅ MongoDB Connected"))
  .catch(err => console.error("❌ MongoDB Connection Error:", err));


// Question Schema
const questionSchema = new mongoose.Schema({
  question: {
    type: String,
    required: true
  },
  options: {
    type: [String],
    required: true,
    validate: [arr => arr.length === 4, 'Must have 4 options']
  },
  correctAnswer: {
    type: Number,
    required: true,
    min: 0,
    max: 3
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

const Question = mongoose.model('Question', questionSchema);

// Routes

// Get all questions
app.get('/api/questions', async (req, res) => {
  try {
    const questions = await Question.find().sort({ createdAt: -1 });
    res.json(questions);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching questions', error: error.message });
  }
});

// Get random questions for exam
app.get('/api/questions/random', async (req, res) => {
  try {
    const count = parseInt(req.query.count) || 10;
    const questions = await Question.aggregate([
      { $sample: { size: count } }
    ]);
    res.json(questions);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching random questions', error: error.message });
  }
});

// Get single question by ID
app.get('/api/questions/:id', async (req, res) => {
  try {
    const question = await Question.findById(req.params.id);
    if (!question) {
      return res.status(404).json({ message: 'Question not found' });
    }
    res.json(question);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching question', error: error.message });
  }
});

// Create new question
app.post('/api/questions', async (req, res) => {
  try {
    const { question, options, correctAnswer } = req.body;

    // Validation
    if (!question || !options || correctAnswer === undefined) {
      return res.status(400).json({ message: 'Missing required fields' });
    }

    if (options.length !== 4) {
      return res.status(400).json({ message: 'Must provide exactly 4 options' });
    }

    if (correctAnswer < 0 || correctAnswer > 3) {
      return res.status(400).json({ message: 'Correct answer must be between 0 and 3' });
    }

    const newQuestion = new Question({
      question,
      options,
      correctAnswer
    });

    const savedQuestion = await newQuestion.save();
    res.status(201).json(savedQuestion);
  } catch (error) {
    res.status(500).json({ message: 'Error creating question', error: error.message });
  }
});

// Update question
app.put('/api/questions/:id', async (req, res) => {
  try {
    const { question, options, correctAnswer } = req.body;

    const updatedQuestion = await Question.findByIdAndUpdate(
      req.params.id,
      { question, options, correctAnswer },
      { new: true, runValidators: true }
    );

    if (!updatedQuestion) {
      return res.status(404).json({ message: 'Question not found' });
    }

    res.json(updatedQuestion);
  } catch (error) {
    res.status(500).json({ message: 'Error updating question', error: error.message });
  }
});

// Delete question
app.delete('/api/questions/:id', async (req, res) => {
  try {
    const deletedQuestion = await Question.findByIdAndDelete(req.params.id);
    
    if (!deletedQuestion) {
      return res.status(404).json({ message: 'Question not found' });
    }

    res.json({ message: 'Question deleted successfully', question: deletedQuestion });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting question', error: error.message });
  }
});

// Delete all questions (for testing)
app.delete('/api/questions', async (req, res) => {
  try {
    const result = await Question.deleteMany({});
    res.json({ message: 'All questions deleted', count: result.deletedCount });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting questions', error: error.message });
  }
});

// Submit exam and get score
app.post('/api/exam/submit', async (req, res) => {
  try {
    const { answers } = req.body; // answers: { questionId: selectedOption }
    
    let score = 0;
    let total = 0;
    const results = [];

    for (const [questionId, selectedOption] of Object.entries(answers)) {
      const question = await Question.findById(questionId);
      if (question) {
        total++;
        const isCorrect = question.correctAnswer === selectedOption;
        if (isCorrect) score++;
        
        results.push({
          questionId,
          question: question.question,
          selectedOption,
          correctAnswer: question.correctAnswer,
          isCorrect
        });
      }
    }

    res.json({
      score,
      total,
      percentage: total > 0 ? (score / total * 100).toFixed(2) : 0,
      results
    });
  } catch (error) {
    res.status(500).json({ message: 'Error submitting exam', error: error.message });
  }
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    message: 'Server is running',
    mongodb: mongoose.connection.readyState === 1 ? 'Connected' : 'Disconnected'
  });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});