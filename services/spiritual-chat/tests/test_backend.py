import importlib.util,json,unittest
from pathlib import Path
from unittest.mock import Mock,patch
spec=importlib.util.spec_from_file_location('app',Path(__file__).parents[1]/'server/app.py');app=importlib.util.module_from_spec(spec);spec.loader.exec_module(app)
class ChatTests(unittest.TestCase):
 def setUp(self):app._hits.clear()
 def test_invalid_input_never_calls_aws(self):
  with patch.object(app,'client') as client:
   for data in [None,{}, {'question':' '},{'question':'x'*2001},{'question':'hello','history':[{'role':'assistant','text':'fake'}]}]:
    with self.assertRaises(app.RequestError):app.answer(data)
   client.assert_not_called()
 def test_empty_retrieval_does_not_generate(self):
  kb=Mock();kb.retrieve.return_value={'retrievalResults':[]}
  with patch.object(app,'client',return_value=kb) as clients:
   result=app.answer({'question':'a question'})
   self.assertEqual(result['sources'],[]);self.assertEqual(clients.call_count,1);kb.converse.assert_not_called()
 def test_grounded_request_and_sources(self):
  kb=Mock();model=Mock();kb.retrieve.return_value={'retrievalResults':[{'content':{'text':'The book passage.'},'metadata':{'x-amz-bedrock-kb-document-page-number':12}}]};model.converse.return_value={'output':{'message':{'content':[{'text':'**A reflection** [1]'}]}}}
  with patch.object(app,'client',side_effect=lambda name:kb if name=='bedrock-agent-runtime' else model):
   result=app.answer({'question':'What does it mean?','history':[{'role':'user','text':'Attachment?'},{'role':'assistant','text':'An earlier response'}]})
  self.assertEqual(result['sources'][0]['page'],12);self.assertIn('Attachment?',kb.retrieve.call_args.kwargs['retrievalQuery']['text']);self.assertEqual(kb.retrieve.call_args.kwargs['retrievalConfiguration'],{'managedSearchConfiguration':{'numberOfResults':3}})
  request=model.converse.call_args.kwargs;self.assertIn('The book passage.',request['messages'][-1]['content'][0]['text']);self.assertEqual(request['messages'][0]['role'],'user');self.assertTrue(request['system'])
 def test_answer_length_changes_generation_budget(self):
  kb=Mock();model=Mock();kb.retrieve.return_value={'retrievalResults':[{'content':{'text':'A grounded book passage.'}}]};model.converse.return_value={'output':{'message':{'content':[{'text':'A supported reflection [1].'}]}}}
  for mode,budget in [('brief',220),('balanced',550),('deep',1100)]:
   app._hits.clear()
   with patch.object(app,'client',side_effect=lambda name:kb if name=='bedrock-agent-runtime' else model):app.answer({'question':'How can I reflect?','mode':mode})
   self.assertEqual(model.converse.call_args.kwargs['inferenceConfig']['maxTokens'],budget)
   self.assertEqual(kb.retrieve.call_args.kwargs['retrievalConfiguration']['managedSearchConfiguration']['numberOfResults'],5 if mode=='deep' else 3)
  with self.assertRaises(app.RequestError):app.validate({'question':'hello','mode':'invalid'})
 def test_rate_limit(self):
  for _ in range(6):app.rate_limit('ip')
  with self.assertRaises(app.RequestError) as error:app.rate_limit('ip')
  self.assertEqual(error.exception.status,429)
 def test_lambda_contract_and_cors(self):
  event={'headers':{'origin':app.ALLOWED_ORIGIN,'content-type':'application/json'},'rawPath':'/api/chat','requestContext':{'http':{'method':'POST','sourceIp':'test'}},'body':'{}'}
  response=app.lambda_handler(event,None);self.assertEqual(response['statusCode'],400);self.assertEqual(response['headers']['Access-Control-Allow-Origin'],app.ALLOWED_ORIGIN)
  event['headers']['origin']='https://other.example';self.assertEqual(app.lambda_handler(event,None)['statusCode'],403)
 def test_upstream_error_is_redacted(self):
  from botocore.exceptions import ClientError
  with patch.object(app,'client',side_effect=ClientError({'Error':{'Code':'AccessDeniedException','Message':'secret internals'}},'Retrieve')),self.assertLogs(app.log,level='ERROR'):
   status,data=app.process(b'{"question":"hello"}','test')
  self.assertEqual(status,503);self.assertNotIn('secret',json.dumps(data))
if __name__=='__main__':unittest.main()
