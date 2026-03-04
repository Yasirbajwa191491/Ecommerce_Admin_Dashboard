# Graphite Stacking Development Rules

## 🏗️ Stacking Philosophy

Always think in terms of **small, focused, reviewable changes** that build upon each other logically.

## 📏 Commit & PR Size Guidelines

### ✅ DO: Keep Changes Small and Focused

- **Maximum 200 lines changed per commit** (excluding generated files)
- **One logical feature/fix per commit**
- **Maximum 3-5 files changed per commit** (unless refactoring)
- **Each commit should be independently reviewable**

### ❌ DON'T: Create Monolithic Changes

- Avoid commits with >500 lines of changes
- Don't mix unrelated changes (features + bug fixes + refactoring)
- Don't include formatting changes with logic changes

## 🎯 Commit Message Standards

### Format Requirements

```
<type>(<scope>): <description>

[optional body]

[optional footer(s)]
```

### Types (use these exact words)

- `feat`: new feature
- `fix`: bug fix
- `refactor`: code change that neither fixes bug nor adds feature
- `style`: formatting, missing semicolons, etc (no code change)
- `test`: adding missing tests or correcting existing tests
- `docs`: documentation only changes
- `chore`: maintenance tasks, dependency updates

### Examples

```
feat(auth): add OAuth integration
fix(payments): resolve timeout in Stripe webhook
refactor(utils): extract validation helpers
test(auth): add integration tests for login flow
```

## 🔗 Stacking Strategy

### Branch Naming Convention

```
<username>/<feature-area>/<description>
<username>/<feature-area>/<description>-<stack-number>

Examples:
john/auth/oauth-setup
john/auth/oauth-setup-2
john/auth/oauth-setup-3
```

### Stack Planning

Before starting, plan your stack:

1. **Base**: Foundation changes (types, interfaces, utils)
2. **Core**: Main implementation
3. **Features**: Specific functionality
4. **Tests**: Comprehensive test coverage
5. **Docs**: Documentation updates

### Dependencies

- Each commit must build successfully on its own
- Each commit must pass all existing tests
- Later commits can depend on earlier ones in the stack
- Avoid creating circular dependencies between stacks

## 🔄 Code Review Guidelines

### For Authors

- **Include stack context** in PR descriptions
- **Explain dependencies** clearly
- **Keep PR descriptions short** but informative
- **Respond to feedback quickly** to avoid blocking dependent PRs

### PR Description Template

```
## Stack Position
Part X of Y in the [feature-name] stack
Depends on: #123
Enables: #125

## Changes
- Brief bullet points of what changed
- Why this change was needed
- Any breaking changes

## Testing
- [ ] Unit tests pass
- [ ] Integration tests pass
- [ ] Manual testing completed

## Stack Overview
[Brief description of the overall feature/change]
```

## 🚀 Development Workflow

### ⚠️ ALWAYS CREATE A NEW STACK

**Rule: Every time you start working, create a new stack. Never work directly on main/dev.**

```bash
# ✅ ALWAYS do this when starting work
gt create feature/your-feature-name

# ❌ NEVER do this
git checkout main
# make changes directly...
```

### Starting a New Stack

1. `gt create` - Create first branch in stack
2. Make small, focused changes
3. `gt submit` - Create PR
4. `gt create` - Create next branch in stack
5. Repeat until feature complete

### Daily Workflow

1. **If starting new work:** `gt create feature/new-feature` - ALWAYS create new stack
2. `gt sync` - Update your stack with latest main
3. Make changes to current branch
4. Commit with proper message format
5. `gt submit` - Update PR
6. Move to next branch in stack

### Before Merging

- All tests pass
- All reviews approved  
- No merge conflicts
- Documentation updated
- Stack order verified

## 🛡️ Quality Gates

### Pre-Commit Requirements

- [ ] **Working on a feature branch (not main/dev)**
- [ ] Linting passes
- [ ] Type checking passes
- [ ] Unit tests pass
- [ ] Commit message follows format
- [ ] Changes are < 200 lines (excluding generated)

### Pre-Submit Requirements

- [ ] All commits in PR are related
- [ ] PR description includes stack context
- [ ] Dependencies clearly documented
- [ ] No TODO comments left in code
- [ ] Error handling implemented

### Pre-Merge Requirements

- [ ] All CI checks pass
- [ ] 2+ approvals (for core changes)
- [ ] Stack dependencies verified
- [ ] Documentation updated
- [ ] Breaking changes documented

## 📁 File Organization Rules

### Keep Related Changes Together

- Database changes (schema + migrations) in same commit
- Component + its tests in same commit
- Type definitions + implementations together

### Separate Concerns

- Separate commits for:
  - New features vs bug fixes
  - Frontend vs backend changes
  - Infrastructure vs application code
  - Refactoring vs new functionality

## 🧪 Testing Requirements

### Test Coverage per Commit

- New features must include tests
- Bug fixes must include regression tests
- Refactoring must maintain existing test coverage
- Tests should be in same commit as implementation

### Integration Testing

- Each PR should work independently
- Stack integration tested at the end
- E2E tests updated for user-facing changes

## 📝 Documentation Standards

### Code Documentation

- Public APIs must have JSDoc comments
- Complex logic must have inline comments
- README updates for new features
- Breaking changes documented in commit message

### Stack Documentation

- High-level stack overview in first PR
- Architecture decisions documented
- Migration guides for breaking changes

## ⚠️ Common Anti-Patterns to Avoid

### ❌ Stack Smells

- **Working directly on main/dev branch** (ALWAYS create new stack)
- Commits that are too large (>200 lines)
- Mixing multiple concerns in one commit
- Dependent PRs that could be independent
- Circular dependencies between stacks
- Merge commits in stack history

### ❌ Code Smells

- TODO comments without tickets
- Console.log statements left in code
- Commented-out code blocks
- Missing error handling
- Hardcoded values

## 🎛️ Tools & Automation

### Required Tools

- Graphite CLI (`gt`) for stack management
- Husky for git hooks
- ESLint for code quality
- Prettier for formatting
- TypeScript for type checking

### Automated Checks

- Pre-commit: linting, formatting, type checking
- Pre-push: tests, build verification
- CI: full test suite, security scans
- Post-merge: deployment verification

## 🚀 Getting Started with Graphite

### Installation

```bash
# Install Graphite CLI using Bun
bun install -g @withgraphite/graphite-cli
gt --version
```

### Initialize Graphite in Your Repository

```bash
# Initialize Graphite in your repo
gt repo init

# Authenticate with GitHub
gt auth --token <your-github-token>

# Or use interactive auth
gt auth
```

### Your First Stack

```bash
# Create first branch in stack
gt create feature/payment-improvements

# Make small, focused changes (< 200 lines)
git add .
git commit -m "feat(payments): add validation utilities"

# Submit PR for current branch
gt submit

# Create next branch in stack (builds on previous)
gt create feature/payment-improvements-2

# Make next set of changes
git add .
git commit -m "feat(payments): implement Stripe integration"
gt submit

# Continue stacking...
```

### Daily Commands

```bash
# Sync your stack with latest main
gt sync

# See your current stack
gt log --stack

# Switch between branches in stack  
gt checkout <branch-name>

# Update PR for current branch
gt submit

# When ready to merge (merge from bottom up)
gt merge
```

### Package Management with Bun

```bash
# Install dependencies
bun install

# Run scripts
bun run dev
bun run build
bun run test

# Add new dependencies
bun add <package>
bun add -D <dev-package>
```

## 🎯 Success Metrics

### Good Stacking Indicators

- PRs reviewed within 24 hours
- <50 line average PR size
- <2 rounds of review feedback
- Zero merge conflicts
- Fast feedback cycles

### Track These Metrics

- Time from PR creation to merge
- Number of review rounds per PR
- Lines of code per PR
- Test coverage per commit
- Stack completion time

---

Remember: **The goal is to make code reviews fast, thorough, and enjoyable for everyone involved.**
