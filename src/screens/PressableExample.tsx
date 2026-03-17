/*
 * Shows how Pressable can be used on TV
 */

import {useCallback, useMemo, useRef, useState} from 'react';

import {
  ExpoSpeechRecognitionModule,
  useSpeechRecognitionEvent,
} from 'expo-speech-recognition';
import {ScrollView, Text} from 'react-native';
import {
  Pressable,
  RowContainer,
  SectionContainer,
} from '../common/StyledComponents';

const PressableExample = () => {
  const isPressingRef = useRef(false);
  const [recognizing, setRecognizing] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [statusMessage, setStatusMessage] = useState(
    'Hold the button and speak.',
  );
  const [errorMessage, setErrorMessage] = useState('');

  const speechDiagnostics = useMemo(() => {
    let recognitionAvailable = false;
    let defaultService = 'Unavailable';
    let services: string[] = [];

    try {
      recognitionAvailable =
        ExpoSpeechRecognitionModule.isRecognitionAvailable();
    } catch (error) {
      console.log('Unable to read recognition availability', error);
    }

    try {
      services = ExpoSpeechRecognitionModule.getSpeechRecognitionServices();
    } catch (error) {
      console.log('Unable to read speech services', error);
    }

    try {
      defaultService =
        ExpoSpeechRecognitionModule.getDefaultRecognitionService()
          ?.packageName ?? 'Unavailable';
    } catch (error) {
      console.log('Unable to read default speech service', error);
    }

    return {
      defaultService,
      recognitionAvailable,
      services,
    };
  }, []);

  useSpeechRecognitionEvent('start', () => {
    setRecognizing(true);
    setStatusMessage('Listening... release the button to stop.');
    setErrorMessage('');
  });

  useSpeechRecognitionEvent('end', () => {
    setRecognizing(false);
    setStatusMessage(currentMessage =>
      currentMessage === 'Stopping recognition...'
        ? 'Transcript ready.'
        : currentMessage,
    );
  });

  useSpeechRecognitionEvent('result', event => {
    const nextTranscript = event.results[0]?.transcript ?? '';
    setTranscript(nextTranscript);
    setStatusMessage(
      event.isFinal
        ? 'Transcript ready.'
        : 'Listening... release the button to stop.',
    );
  });

  useSpeechRecognitionEvent('nomatch', () => {
    setTranscript('');
    setStatusMessage('No speech matched. Try again.');
    setErrorMessage('');
  });

  useSpeechRecognitionEvent('error', event => {
    setRecognizing(false);
    setStatusMessage('Speech recognition failed.');
    setErrorMessage(`${event.error}: ${event.message}`);
    console.log('error code:', event.error, 'error message:', event.message);
  });

  const handlePressIn = useCallback(async () => {
    if (recognizing || isStarting) {
      return;
    }

    isPressingRef.current = true;
    setIsStarting(true);
    setTranscript('');
    setErrorMessage('');

    if (!speechDiagnostics.recognitionAvailable) {
      setStatusMessage(
        'No speech recognition service is available. Try the same screen on a mobile device.',
      );
      setIsStarting(false);
      return;
    }

    setStatusMessage('Requesting microphone access...');

    try {
      const permissionResult =
        await ExpoSpeechRecognitionModule.requestMicrophonePermissionsAsync();

      if (!permissionResult.granted) {
        setStatusMessage('Microphone permission is required.');
        return;
      }

      if (!isPressingRef.current) {
        setStatusMessage('Hold the button and speak.');
        return;
      }

      ExpoSpeechRecognitionModule.start({
        lang: 'en-US',
        interimResults: true,
        continuous: false,
        maxAlternatives: 1,
      });
    } catch (error) {
      setStatusMessage('Unable to start speech recognition.');
      setErrorMessage(
        error instanceof Error ? error.message : 'Unknown speech error.',
      );
    } finally {
      setIsStarting(false);
    }
  }, [isStarting, recognizing, speechDiagnostics.recognitionAvailable]);

  const handlePressOut = useCallback(() => {
    isPressingRef.current = false;

    if (!recognizing) {
      if (!isStarting) {
        setStatusMessage(currentMessage =>
          currentMessage === 'Requesting microphone access...'
            ? 'Hold the button and speak.'
            : currentMessage,
        );
      }

      return;
    }

    setStatusMessage('Stopping recognition...');
    ExpoSpeechRecognitionModule.stop();
  }, [isStarting, recognizing]);

  const servicesLabel =
    speechDiagnostics.services.length > 0
      ? speechDiagnostics.services.join(', ')
      : 'None visible';

  return (
    <SectionContainer title="hold-to-talk speech recognition">
      <RowContainer>
        <Pressable
          hasTVPreferredFocus
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          label={(pressed: boolean, focused: boolean) => {
            if (pressed || recognizing || isStarting) {
              return 'Release to stop';
            }

            return focused ? 'Hold to talk' : 'Hold to talk';
          }}
        />
        <Pressable
          onPress={() => {
            setTranscript('');
            setErrorMessage('');
            setStatusMessage('Hold the button and speak.');
          }}
          label={() => 'Clear transcript'}
        />
      </RowContainer>

      <ScrollView>
        <Text>
          Speech recognition available:{' '}
          {`${speechDiagnostics.recognitionAvailable}`}
        </Text>
        <Text>Default service: {speechDiagnostics.defaultService}</Text>
        <Text>Visible services: {servicesLabel}</Text>
        <Text>Status: {statusMessage}</Text>
        <Text>Transcript: {transcript || 'Nothing recognized yet.'}</Text>
        {errorMessage ? <Text>Error: {errorMessage}</Text> : null}
      </ScrollView>
    </SectionContainer>
  );
};

export default PressableExample;
