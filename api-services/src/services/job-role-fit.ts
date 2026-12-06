const roleSkills = [
    { title: "Frontend Developer", skills: ["JavaScript", "TypeScript", "React", "HTML", "CSS", "Accessibility"] },
    { title: "Backend Developer", skills: ["Python", "Node.js", "Java", "REST APIs", "SQL", "PostgreSQL"] },
    { title: "Full-Stack Developer", skills: ["React", "TypeScript", "Node.js", "REST APIs", "SQL", "PostgreSQL"] },
    { title: "Data Analyst", skills: ["SQL", "Excel", "Python", "Power BI", "Tableau", "Statistics"] },
    { title: "Data Engineer", skills: ["Python", "SQL", "Spark", "Airflow", "ETL", "Data Warehousing"] },
    { title: "Machine Learning Engineer", skills: ["Python", "Machine Learning", "Statistics", "PyTorch", "TensorFlow", "scikit-learn"] },
    { title: "DevOps Engineer", skills: ["Linux", "Docker", "Kubernetes", "Terraform", "AWS", "CI/CD"] },
    { title: "QA Automation Engineer", skills: ["Selenium", "Playwright", "Cypress", "JavaScript", "API Testing", "CI/CD"] },
    { title: "UX / UI Designer", skills: ["Figma", "Prototyping", "User Research", "Interaction Design", "Accessibility", "Design Systems"] },
];

const skillAliases: Record<string, string> = {
    js: "javascript", ts: "typescript", "react.js": "react", reactjs: "react",
    nodejs: "node.js", postgres: "postgresql", "rest api": "rest apis",
    html5: "html", css3: "css", "microsoft excel": "excel", powerbi: "power bi",
    "amazon web services": "aws", k8s: "kubernetes", sklearn: "scikit-learn",
};

export function getRoleFits(skills: string[]) {
    const knownSkills = new Set(skills.map(skill => {
        const name = skill.trim().toLowerCase();
        return Object.prototype.hasOwnProperty.call(skillAliases, name) ? skillAliases[name] : name;
    }).filter(Boolean));

    return roleSkills
        .map(({ title, skills: typicalSkills }) => ({
            title,
            matchedSkills: typicalSkills.filter(skill => knownSkills.has(skill.toLowerCase())),
            skillsToExplore: typicalSkills.filter(skill => !knownSkills.has(skill.toLowerCase())),
        }))
        .filter(role => role.matchedSkills.length >= 2)
        .sort((a, b) => b.matchedSkills.length - a.matchedSkills.length || a.title.localeCompare(b.title))
        .slice(0, 4);
}
