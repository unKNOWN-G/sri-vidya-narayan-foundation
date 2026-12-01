"""Deploy the dedicated chat backend using a suitably authorized AWS profile."""
import argparse,json,time
from pathlib import Path
import boto3
from botocore.exceptions import ClientError
ROOT=Path(__file__).resolve().parents[1]

def template():
 sub=lambda s:{'Fn::Sub':s}
 get=lambda name,attribute:{'Fn::GetAtt':[name,attribute]}
 ref=lambda name:{'Ref':name}
 return {
  'AWSTemplateFormatVersion':'2010-09-09',
  'Description':'Bhaja Govindam chat; uses an existing least-privilege Lambda execution role.',
  'Parameters':{'AllowedOrigin':{'Type':'String','Default':'https://unknown-g.github.io'},'RuntimeRoleArn':{'Type':'String','Default':'arn:aws:iam::462900316864:role/bhaja-govindam-chat-runtime'},'DailyLimit':{'Type':'Number','Default':200,'MinValue':1,'MaxValue':10000}},
  'Resources':{
   'Budget':{'Type':'AWS::DynamoDB::Table','Properties':{'TableName':'bhaja-govindam-chat-budget','BillingMode':'PAY_PER_REQUEST','AttributeDefinitions':[{'AttributeName':'id','AttributeType':'S'}],'KeySchema':[{'AttributeName':'id','KeyType':'HASH'}],'TimeToLiveSpecification':{'AttributeName':'expires_at','Enabled':True}}},
   'Logs':{'Type':'AWS::Logs::LogGroup','Properties':{'LogGroupName':'/aws/lambda/bhaja-govindam-chat','RetentionInDays':14}},
   'Chat':{'Type':'AWS::Lambda::Function','DependsOn':'Logs','Properties':{'FunctionName':'bhaja-govindam-chat','Runtime':'python3.12','Architectures':['arm64'],'Handler':'index.lambda_handler','Role':ref('RuntimeRoleArn'),'MemorySize':256,'Timeout':90,'Environment':{'Variables':{'ALLOWED_ORIGIN':ref('AllowedOrigin'),'BUDGET_TABLE':ref('Budget'),'DAILY_REQUEST_LIMIT':ref('DailyLimit')}},'Code':{'ZipFile':(ROOT/'server/app.py').read_text()}}},
   'Url':{'Type':'AWS::Lambda::Url','Properties':{'TargetFunctionArn':ref('Chat'),'AuthType':'NONE'}},
   'UrlPermission':{'Type':'AWS::Lambda::Permission','Properties':{'FunctionName':ref('Chat'),'Action':'lambda:InvokeFunctionUrl','Principal':'*','FunctionUrlAuthType':'NONE'}},
   'InvokePermission':{'Type':'AWS::Lambda::Permission','Properties':{'FunctionName':ref('Chat'),'Action':'lambda:InvokeFunction','Principal':'*','InvokedViaFunctionUrl':True}}
  },
  'Outputs':{'ApiBase':{'Value':get('Url','FunctionUrl')},'FunctionName':{'Value':ref('Chat')}}
 }

def main():
 parser=argparse.ArgumentParser();parser.add_argument('--profile');parser.add_argument('--region',default='ap-southeast-2');parser.add_argument('--stack-name',default='bhaja-govindam-chat');parser.add_argument('--runtime-role-arn',default='arn:aws:iam::462900316864:role/bhaja-govindam-chat-runtime');parser.add_argument('--write-template',action='store_true');parser.add_argument('--configure',type=Path,help='Optional second frontend config.js path to update after success');args=parser.parse_args()
 body=json.dumps(template(),ensure_ascii=False,indent=2)
 (ROOT/'infra/cloudformation.json').write_text(body)
 if args.write_template:print('Wrote infra/cloudformation.json');return
 session=boto3.Session(profile_name=args.profile,region_name=args.region);cf=session.client('cloudformation')
 try:
  cf.describe_stacks(StackName=args.stack_name);exists=True
 except ClientError as error:
  if error.response['Error']['Code']=='ValidationError' and 'does not exist' in str(error):exists=False
  else:raise
 try:
  if exists:cf.update_stack(StackName=args.stack_name,TemplateBody=body,Parameters=[{'ParameterKey':'RuntimeRoleArn','ParameterValue':args.runtime_role_arn}])
  else:cf.create_stack(StackName=args.stack_name,TemplateBody=body,Parameters=[{'ParameterKey':'RuntimeRoleArn','ParameterValue':args.runtime_role_arn}],Tags=[{'Key':'Project','Value':'BhajaGovindam'}])
 except ClientError as error:
  if 'No updates are to be performed' not in str(error):raise
 while True:
  stack=cf.describe_stacks(StackName=args.stack_name)['Stacks'][0];status=stack['StackStatus'];print(status,flush=True)
  if status in ('CREATE_COMPLETE','UPDATE_COMPLETE'):break
  if 'FAILED' in status or 'ROLLBACK' in status:raise RuntimeError('Deployment failed; inspect CloudFormation stack events: '+status)
  time.sleep(10)
 url=next(x['OutputValue'] for x in stack['Outputs'] if x['OutputKey']=='ApiBase').rstrip('/')
 config='// Public endpoint only. Credentials remain in the AWS execution role.\nwindow.SWAMIJI_CONFIG = '+json.dumps({'apiBase':url,'deployed':True})+';\n'
 (ROOT.parents[1]/'src/ask-swamiji/config.js').write_text(config)
 if args.configure:args.configure.write_text(config)
 print('Backend deployed:',url);print('Rebuild and publish GitHub Pages to activate the frontend connection.')
if __name__=='__main__':main()
