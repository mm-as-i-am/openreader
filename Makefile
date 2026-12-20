help:
	cat Makefile

start:
	npx expo start

start-dev:
	npx expo start --dev-client

install:
	echo npx expo install 

android-build-staging:
	eas build -p android --profile staging

android-build-development:
	eas build -p android --profile development

android-build-preview:
	eas build -p android --profile preview

android-build-production:
	eas build -p android --profile production

ios-build-staging:
	eas build -p ios --profile iosstaging --auto-submit

ios-build-production:
	eas build -p ios --profile production --auto-submit

