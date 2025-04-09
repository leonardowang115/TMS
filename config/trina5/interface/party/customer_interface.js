/**
* 客户--MDM客户基础信息表下放接口
* 描述: 1、MDM->IPAAS->TMS; IPAAS下放客户信息基础数据
* @param $
* @auth hss 20241112
*/
httpHandlers.customer_basic= {
    post: function ($, httpRequest, httpResponse) {
        var logger = common.getLogger("===========port_address");
        var jsonText;//接收参数
        //返回报文map
        var respData = common.hashMap()
        try {
         $.doInNewTransaction(function (status) {
            var map = common.hashMap();
            //获取上游IPAAS传输过来的仓库库位信息
             jsonText = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8);
           //logger.info("==============jsonText================" + jsonText)
            //增加报文原始信息存储
            if (common.isNullOrEmptyNew(jsonText)) {
               throw "报文信息为空";
            }
            var rows = JSON.parse(jsonText);         
            rows.forEach(function(aux){
               var row= aux.operatorData_cn;//获取中文json 
            //=========获取json中的参数============
            var CerpOperatingUnit = row.C_ERPOperatingUnit;//ERP业务实体分配 ID
            var CerpOperatingUnitEn = row.C_ERPOperatingUnit_EN;//ERP业务实体分配 Name
            var ProductId = row.Product_ID;//MDM ID
            var CcustomerName = row.C_CustomerName;//客户名称
            var CcustomerCode = row.C_CustomerCode;//客户编码
            var CcertificateId = row.C_CertificateID;//国内身份证号码
            var CforeignPersonId = row.C_ForeignPersonID;//境外个人身份ID
            var CorganizationType = row.C_OrganizationType;//客户组织性质
            var CcNTaxRegistrationCode = row.C_CNTaxRegistrationCode;//社会统一代码
            var Ccountry = row.C_Country;//国家/地区（注册地）代码
            var Cprovince = row.C_Province;//省份
            var Ccity = row.C_City;//城市
            var Ccounty = row.C_County;//区县
            var CzipCode = row.C_ZipCode;//邮编
            var CaddressDetail = row.C_AddressDetail;//详细注册地址
            var CaddressName = row.C_AddressName;//地址简称
            var Csfid = row.C_SFID;//Salesforce客户编码
            var CdmsidRsvg= row.C_DMSID_RSVG;//DMS-RSVG客户编码
            var CdmsidSvcgapae  = row.C_DMSID_SVCGAPAE;//DMS-SVCG 亚太客户编码
            var Cregion = row.C_Region;//区域
            var CregionEn = row.C_Region_EN;//区域名称
            var Cattr1 = row.C_Attr1;//联系人
            var Cattr2 = row.C_Attr2;//电子邮箱
            var Cattr3 = row.C_Attr3;//联系电话
         //===========更新标识信息，业务判断============
         var gkMap = common.hashMap();//客户map
             // gkMap.put("refer_id",ProductId); //MDMID
              gkMap.put("name",CcustomerName); //客户名称
              gkMap.put("code",CcustomerCode); //客户编码
              gkMap.put("sfid",Csfid); //Salesforce客户编码
              gkMap.put("dmsid_rsvg",CdmsidRsvg); //DMS-RSVG客户编码
              gkMap.put("dmsid_svcgapae",CdmsidSvcgapae); //DMS-SVCG 亚太客户编码
              gkMap.put("postal_code",CzipCode); //邮编
              gkMap.put("country_code",Ccountry); //国家区域编码
              gkMap.put("province_code",Cprovince); //省州郡
              gkMap.put("city_code",Ccity); //城市
              gkMap.put("district_code",Ccounty);//区县
              gkMap.put("description",CaddressDetail); //详细注册地址
              gkMap.put("erp_operating_unit",CerpOperatingUnit); //ERP业务实体分配ID
              gkMap.put("erp_operating_unit_en",CerpOperatingUnitEn); //ERP业务实体分配name
              gkMap.put("type","customer"); //客户标识
              gkMap.put("data_source","MDM");//数据来源
              gkMap.put("is_active",1);//数据来源
              gkMap.put("cmbu",1);//是否组件参与者
              gkMap.put("tbu",1);//是否支架参与者
              gkMap.put("mmbu",1);//是否主材参与者
              gkMap.put("esbu",1);//是否储能参与者
            //====查询客户数据是否存在===
            var customerId;
            var data = $.queryService.select("md_customer_query").eq("code",CcustomerCode).findAll("id");
             if(data.size()==0){
               customerId= gkMap.id;//获取id
                $.queryService.insert("md_customer_query",gkMap);

             }else{
               customerId= data.get(0).id;
               $.queryService.createUpdate("md_customer_query").set(gkMap).eq("code", CcustomerCode).update(); 

             }
             logger.info("customerId=============="+customerId)
             //=========新建客户的同时，新增联系人===========
            var idCard =CcertificateId;
             if(common.isNullOrEmptyNew(idCard)){
                idCard=CforeignPersonId;//身份证信息
             }
             var contactMap = common.hashMap();
                 contactMap.put("name",Cattr1);//联系人
                 contactMap.put("phone",Cattr3);//联系电话手机
                 contactMap.put("email",Cattr2);//邮箱
                 contactMap.put("id_card",Cattr2);;//身份证id_card
                 contactMap.put("type","party_contact");//类型：参与者联系人
                 contactMap.put("cmbu",1);//是否组件参与者
                 contactMap.put("tbu",1);//是否支架参与者
                 contactMap.put("mmbu",1);//是否主材参与者
                 contactMap.put("esbu",1);//是否储能参与者
                 contactMap.put("is_active",1);//数据来源
                 contactMap.put("party_id",customerId);//客户
                 contactMap.put("party_code",CcustomerCode);
                 contactMap.put("party_name",CcustomerName);
             //====查询参与者联系人数据是否存在，根据手机号+客户参与者查询===
             var dataM=0;
             var select= $.queryService.select("md_party_contact_query");  
             if(!common.isNullOrEmptyNew(Cattr3) && common.isNullOrEmptyNew(Cattr2)){
                  dataM = select.eq("phone",Cattr3).isNull("email").eq("party_code",CcustomerCode).count();

             }else if(common.isNullOrEmptyNew(Cattr3) && !common.isNullOrEmptyNew(Cattr2)){
                  dataM = select.isNull("phone").eq("email",Cattr2).eq("party_code",CcustomerCode).count();

             }else if(!common.isNullOrEmptyNew(Cattr3) && !common.isNullOrEmptyNew(Cattr2)){
                  dataM = select.eq("phone",Cattr3).eq("email",Cattr2).eq("party_code",CcustomerCode).count();
             }
             //判断是否更新
             if(dataM==0 && (!common.isNullOrEmptyNew(Cattr3) || !common.isNullOrEmptyNew(Cattr2))){
                $.queryService.insert("md_party_contact_query",contactMap);

             }else{
               if(!common.isNullOrEmptyNew(Cattr3) && common.isNullOrEmptyNew(Cattr2)){
                  $.queryService.createUpdate("md_party_contact_query").set(contactMap).eq("phone",Cattr3).isNull("email").eq("party_code",CcustomerCode).update();

               }else if(common.isNullOrEmptyNew(Cattr3) && !common.isNullOrEmptyNew(Cattr2)){
                     $.queryService.createUpdate("md_party_contact_query").set(contactMap).isNull("phone").eq("email",Cattr2).eq("party_code",CcustomerCode).update(); 

               }else if(!common.isNullOrEmptyNew(Cattr3) && !common.isNullOrEmptyNew(Cattr2)){
                     $.queryService.createUpdate("md_party_contact_query").set(contactMap).eq("phone",Cattr3).eq("email",Cattr2).eq("party_code",CcustomerCode).update(); 

               }

             }     
         })
      });
          //定义返回数据参数
          respData.put("code",'200');
          respData.put("MessageType",'success');
          respData.put("Message",'调用成功');
         //返回报文
         httpResponse.addHeader('Content-Type', 'application/json');
         httpResponse.writer.println(common.toJson(respData));
            
      } catch (e) {
            logger.info("错误信息~~~~~~~~~~~~~~~~~~~~~" + e);
            //构造返回数据
             respData.put("code","400");
             respData.put("MessageType",'faile');
             respData.put("Message",'调用失败:'+e);
            httpResponse.addHeader('Content-Type', 'application/json'); 
            httpResponse.writer.println(common.toJson(respData));
        }
     //调用过公共日志接口方法
     common.insertInterfaceLogCommon ($,"tm_interface_log","customer_basic","客户信息接口下放",jsonText,respData,"MDM")
    }
}
httpHandlers.customer_basic.user = "DEFAULT.ADMIN"
httpHandlers.customer_basic.transaction = true
