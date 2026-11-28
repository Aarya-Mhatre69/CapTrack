// Fictional demo content. Every person, project and message here is made up.
module.exports = {
  // [name, email, department, expertise]
  mentors: [
    ['Prof. Rajesh Iyer', 'mentor@demo.edu', 'Computer Engineering', 'IoT, Embedded Systems'],
    ['Prof. Anjali Deshmukh', 'mentor2@demo.edu', 'Computer Engineering', 'AI, Computer Vision'],
    ['Dr. Sunil Bhattacharya', 'sunil@demo.edu', 'Information Technology', 'Cloud, Distributed Systems'],
    ['Prof. Neha Kapoor', 'neha@demo.edu', 'Computer Engineering', 'Web Platforms, UX'],
    ['Dr. Vikram Menon', 'vikram@demo.edu', 'Electronics', 'Robotics, Signal Processing'],
    ['Prof. Farah Shaikh', 'farah@demo.edu', 'Information Technology', 'Cybersecurity, Networks'],
    ['Prof. Gaurav Pillai', 'gaurav@demo.edu', 'Computer Engineering', 'NLP, Data Engineering'],
  ],
  // Waiting for the coordinator's approval, so that screen has something to do.
  newMentors: [
    ['Prof. Ishita Banerjee', 'ishita@demo.edu', 'Information Technology', 'Blockchain'],
    ['Prof. Harsh Vora', 'harsh@demo.edu', 'Electronics', 'VLSI, Sensors'],
  ],

  // [mentor index, progress, project, description, [leader, member, member]]
  activeTeams: [
    [0, 'showcase', 'Smart Greenhouse Monitor', 'Sensor network that tracks soil moisture, temperature and light, and controls irrigation.', ['Aarav Patel', 'Diya Nair', 'Rohan Kulkarni']],
    [1, 'strong', 'Crop Disease Detection', 'Image classifier that flags leaf diseases from phone photos.', ['Ananya Reddy', 'Kabir Singh', 'Meera Joshi']],
    [0, 'steady', 'Campus Energy Dashboard', 'Live electricity use for every block, with alerts for waste.', ['Ishaan Gupta', 'Saanvi Rao', 'Aditya Shetty']],
    [2, 'strong', 'Serverless Result Portal', 'A results portal that stays up when the whole college logs in at once.', ['Vivaan Mehta', 'Tara Krishnan', 'Yash Pawar']],
    [3, 'steady', 'Accessible Library Kiosk', 'Book search with voice, large text and screen reader support.', ['Aanya Sharma', 'Dev Malhotra', 'Nikita Sawant']],
    [4, 'changes', 'Line-Following Delivery Bot', 'A small robot that carries documents between departments.', ['Reyansh Jain', 'Sneha Patil', 'Omkar Jadhav']],
    [5, 'strong', 'Phishing Email Shield', 'Browser extension that explains why a mail looks suspicious.', ['Zoya Khan', 'Pranav Kamble', 'Ritika Das']],
    [0, 'behind', 'Water Tank Level Alerts', 'Ultrasonic level sensing with SMS alerts before tanks run dry.', ['Arjun Nambiar', 'Kiara Fernandes', 'Siddharth More']],
    [6, 'steady', 'Marathi Voice Assistant', 'Answers common college queries in Marathi, Hindi and English.', ['Advait Joshi', 'Mrunal Gokhale', 'Tanvi Bhosale']],
    [1, 'changes', 'Attendance by Face Match', 'Consent-based attendance with an offline fallback.', ['Navya Menon', 'Harshil Shah', 'Ayesha Qureshi']],
    [2, 'strong', 'Hostel Complaint Tracker', 'Complaints with ownership, timelines and escalation.', ['Atharva Kulkarni', 'Pooja Hegde', 'Rudra Chavan']],
    [3, 'behind', 'Canteen Queue Predictor', 'Estimates waiting time so students can order ahead.', ['Myra Dsouza', 'Neel Bhatt', 'Aarohi Salunkhe']],
    [0, 'strong', 'Wearable Fall Detector', 'A wrist sensor that notifies family after a fall.', ['Krish Agarwal', 'Shanaya Iyer', 'Manav Thakur']],
    [5, 'steady', 'Zero-Trust Lab Access', 'Short-lived access to lab machines with a full audit trail.', ['Veer Chopra', 'Anika Sen', 'Parth Dalvi']],
    [6, 'new', 'Resume Skill Mapper', 'Maps resume skills to internship descriptions and shows the gaps.', ['Samaira Kohli', 'Ayaan Mirza', 'Gauri Phadke']],
  ],

  // [status, mentor index, project, [leader, member, member]]
  otherTeams: [
    ['MENTOR_APPROVED', 1, 'Solar Panel Fault Finder', ['Dhruv Saxena', 'Ira Mathur', 'Soham Gharat']],
    ['MENTOR_APPROVED', 2, 'Event Ticketing Without Queues', ['Avni Trivedi', 'Kunal Rane', 'Mahika Pai']],
    ['PENDING', 0, 'Air Quality Mapper', ['Shaurya Bajaj', 'Riddhi Naik', 'Tejas Kadam']],
    ['PENDING', 0, 'Smart Parking Guide', ['Anvi Kulshreshtha', 'Jai Prakash', 'Sanika Mohite']],
    ['PENDING', 1, 'Sign Language Translator', ['Laksh Oberoi', 'Pari Venkatesh', 'Amey Lele']],
    ['REJECTED', 4, 'Drone Photography Club Site', ['Yuvan Raj', 'Charvi Soni', 'Mihir Ambre']],
  ],

  milestones: [
    ['Synopsis & problem statement', 'Problem, objectives and scope in five pages.'],
    ['Requirements & system design', 'Use cases, architecture and data flow.'],
    ['Prototype demonstration', 'A working end-to-end slice of the system.'],
    ['Final report & demo', 'Complete report, results and a live demonstration.'],
  ],

  feedback: {
    approved: [
      'Clear problem statement and a realistic scope. Approved.',
      'The architecture diagram is easy to follow and the data flow holds up. Approved.',
      'Good progress. Add the test results to the appendix before the final report.',
      'Solid work. Tighten the literature comparison table, then move to the next stage.',
    ],
    changes: [
      'The objectives are not measurable yet. State what success looks like with numbers.',
      'The design misses failure handling. Show what happens when the network drops.',
      'The demo works only on sample data. Test it with readings you collected yourselves.',
    ],
  },

  threads: [
    ['Should we include the cost estimate in this document?', 'Yes, a one-page table is enough.'],
    ['We changed the database since the last review. Is that all right?', 'It is fine. Explain why in section 3.'],
    ['Can we demonstrate on a phone instead of a laptop?', 'Yes, but keep a screen recording as backup.'],
  ],

  // [work done, plan for next week]
  logbook: [
    ['Finalised the problem statement and split reading work across the team.', 'Collect ten related papers and summarise them.'],
    ['Summarised related work and compared three existing approaches.', 'Draft the system architecture.'],
    ['Drew the architecture and data flow diagrams and reviewed them together.', 'Set up the repository and a first working module.'],
    ['Set up the repository, coding conventions and the first working module.', 'Connect the module to real input data.'],
    ['Connected real input data and fixed two issues found while testing.', 'Build the first end-to-end flow.'],
    ['Completed the first end-to-end flow and recorded a short demonstration.', 'Handle error cases and measure performance.'],
    ['Handled error cases and measured response time on five test runs.', 'Prepare the prototype review.'],
  ],

  remarks: ['Good detail. Keep the numbers coming.', 'Add who did what next week.', 'Bring the test log to our meeting.', 'On track.'],

  tasks: ['Literature survey notes', 'Finalise architecture diagram', 'Set up database schema', 'Build input module', 'Write unit tests', 'Record demo video', 'Draft chapter 3', 'User testing with classmates'],

  announcements: [
    ['BROADCAST', 1, 'Prototype review moves to Hall B', 'All prototype reviews this week will be held in Hall B, second floor. Reach ten minutes before your slot.'],
    ['HIGH', 3, 'Review 2 rubric is now published', 'Check the criteria before your prototype review. Marks are given to each student individually.'],
    ['NORMAL', 6, 'Weekly logbook reminder', 'Submit one logbook entry every week. Your mentor signs it, and it prints on your interaction sheet.'],
    ['NORMAL', 12, 'Library access for journal papers', 'The library now offers evening access to the digital journal collection for final-year teams.'],
    ['HIGH', 20, 'Plagiarism check before final submission', 'Run your report through the department plagiarism check and attach the summary page.'],
    ['NORMAL', 34, 'Project expo call for volunteers', 'Teams interested in presenting at the annual project expo can speak to their mentor.'],
  ],

  rubrics: [
    { name: 'Review 1 – Synopsis', open: false, criteria: [['Problem definition', 5], ['Literature survey', 5], ['Design & methodology', 10], ['Presentation & viva', 5]] },
    { name: 'Review 2 – Prototype', open: true, criteria: [['Implementation', 10], ['Testing', 5], ['Teamwork', 5], ['Demonstration & viva', 5]] },
  ],
};
