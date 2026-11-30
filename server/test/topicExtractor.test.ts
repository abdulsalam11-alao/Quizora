import assert from "node:assert/strict";
import { test } from "node:test";
import { extractTopicOutline } from "../src/services/topicExtractor";

test("groups numbered subtopics and ignores prose", () => {
  const result = extractTopicOutline([
    "1. Cell Biology",
    "1.1 Cell Structure",
    "1.2 Cell Function",
    "Cells are the basic units of life.",
    "2. Genetics",
  ].join("\n"));

  assert.deepEqual(result, [
    { title: "Cell Biology", subtopics: ["Cell Structure", "Cell Function"] },
    { title: "Genetics", subtopics: [] },
  ]);
});

test("recognizes chapter-style headings and de-duplicates them", () => {
  const result = extractTopicOutline([
    "CHAPTER 1: INTRODUCTION",
    "Introduction",
    "The chapter introduces the topic in detail.",
  ].join("\n"));

  assert.equal(result.length, 1);
  assert.equal(result[0].title, "INTRODUCTION");
});

test("keeps concise title-case topics but ignores sentence-like lines and captions", () => {
  const result = extractTopicOutline([
    "Cell Structure and Function",
    "The Cell Is The Basic Unit Of Life",
    "THE CELL MEMBRANE ALLOWS SELECTIVE MOVEMENT OF MOLECULES",
    "3. The Cell Is The Basic Unit Of Life",
    "FIGURE 2: CELL STRUCTURE",
    "TABLE 1: CELL TYPES",
    "TABLE OF CONTENTS",
    "LIST OF FIGURES",
    "Section of the report",
    "Causes of Cell Death",
  ].join("\n"));

  assert.deepEqual(result, [
    { title: "Cell Structure and Function", subtopics: [] },
    { title: "Causes of Cell Death", subtopics: [] },
  ]);
});

test("ignores academic document metadata and formula fragments while retaining lesson topics", () => {
  const result = extractTopicOutline([
    "UHSv2/2026 University of Ilorin Page 1",
    "TCS 203",
    "Transmission Systems",
    "Lecture Note: Transmission Systems, Signals and Spectra",
    "INTRODUCTION",
    "Course Rationale",
    "Department of Telecommunication Science",
    "Course Writer: Aishat Oladayo Jimoh-Mahmud",
    "PHASE 1: COURSE GUIDE",
    "Course Code TCS 203",
    "Course-Level Learning Outcomes",
    "1.2 × 10^8",
    "1 = 0.637 ; so X(500) =",
    "Lesson 1: The Elements of a Transmission System (Addresses LO1 | Suggested reading time: 40 min)",
  ].join("\n"));

  assert.deepEqual(result, [
    { title: "Transmission Systems", subtopics: [] },
    { title: "The Elements of a Transmission System", subtopics: [] },
  ]);
});
